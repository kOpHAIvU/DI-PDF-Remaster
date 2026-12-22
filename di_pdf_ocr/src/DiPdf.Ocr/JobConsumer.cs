using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;
using RabbitMQ.Client.Exceptions;

namespace DiPdf.Ocr;

/// <summary>
/// Reads <c>ocr_jobs</c> one job at a time (rule O2) and writes each result to <c>ocr_results</c>. A job is
/// acknowledged only once the broker confirmed its result, so a crash never loses one: the job comes back.
/// </summary>
internal sealed class JobConsumer(Settings settings, FileReader reader, ILogger<JobConsumer> logger) : BackgroundService
{
    private static readonly TimeSpan ReconnectDelay = TimeSpan.FromSeconds(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await using var connection = await ConnectAsync(stoppingToken);
        await using var channel = await connection.CreateChannelAsync(
            new CreateChannelOptions(publisherConfirmationsEnabled: true, publisherConfirmationTrackingEnabled: true),
            stoppingToken);

        await channel.QueueDeclareAsync(Queues.Jobs, durable: true, exclusive: false, autoDelete: false,
            arguments: Queues.JobsArguments, cancellationToken: stoppingToken);
        await channel.QueueDeclareAsync(Queues.Results, durable: true, exclusive: false, autoDelete: false,
            cancellationToken: stoppingToken);
        await channel.BasicQosAsync(prefetchSize: 0, prefetchCount: 1, global: false, stoppingToken);

        var consumer = new AsyncEventingBasicConsumer(channel);
        consumer.ReceivedAsync += (_, delivery) => HandleAsync(channel, delivery, stoppingToken);
        await channel.BasicConsumeAsync(Queues.Jobs, autoAck: false, consumer, stoppingToken);
        logger.LogInformation("Waiting for jobs on {Queue}", Queues.Jobs);

        try
        {
            await Task.Delay(Timeout.Infinite, stoppingToken);
        }
        catch (OperationCanceledException)
        {
            // Shutting down: an unacknowledged job goes back on the queue.
        }
    }

    private async Task HandleAsync(IChannel channel, BasicDeliverEventArgs delivery, CancellationToken stoppingToken)
    {
        var job = MessageJson.ReadJob(delivery.Body.Span);
        if (job is null)
        {
            logger.LogWarning("Dropped a message that is not an OCR job");
            await channel.BasicAckAsync(delivery.DeliveryTag, multiple: false, stoppingToken);
            return;
        }

        OcrResult result;
        if (delivery.Redelivered)
        {
            // The last try stopped without an answer, maybe because this PDF crashed the worker. Report it rather
            // than read it again; the API retries with a new job up to its limit (rule O3).
            logger.LogWarning("File {FileId}: job came back unanswered, reporting it as failed", job.FileId);
            result = OcrResult.Failed(job.JobId, job.FileId, FailReason.Error);
        }
        else
        {
            try
            {
                result = await reader.ReadAsync(job, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
        }

        var properties = new BasicProperties { Persistent = true, ContentType = "application/json" };
        await channel.BasicPublishAsync(string.Empty, Queues.Results, mandatory: true, properties,
            MessageJson.WriteResult(result), stoppingToken);
        await channel.BasicAckAsync(delivery.DeliveryTag, multiple: false, stoppingToken);
        logger.LogInformation("File {FileId}: {Status}, {Pages} pages read", job.FileId, result.Status, result.Pages.Count);
    }

    private async Task<IConnection> ConnectAsync(CancellationToken stoppingToken)
    {
        var factory = new ConnectionFactory
        {
            Uri = settings.RabbitMqUrl,
            ClientProvidedName = "di_pdf_ocr",
            AutomaticRecoveryEnabled = true,
            TopologyRecoveryEnabled = true,
            ConsumerDispatchConcurrency = 1,
        };
        while (true)
        {
            try
            {
                return await factory.CreateConnectionAsync(stoppingToken);
            }
            catch (BrokerUnreachableException)
            {
                logger.LogWarning("RabbitMQ is unreachable, trying again in {Seconds} s", ReconnectDelay.TotalSeconds);
                await Task.Delay(ReconnectDelay, stoppingToken);
            }
        }
    }
}
