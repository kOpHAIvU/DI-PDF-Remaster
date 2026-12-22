namespace DiPdf.Ocr;

/// <summary>
/// Queue names and options. They must match di_pdf_backend/src/module/ocr/ocr.constants.ts: RabbitMQ refuses to
/// declare a queue again with other arguments.
/// </summary>
internal static class Queues
{
    public const string Jobs = "ocr_jobs";
    public const string Results = "ocr_results";

    /// <summary>Rule O1: an unread job expires after the URL it carries (24 hours). A 32-bit int, as amqplib sends it.</summary>
    public static readonly Dictionary<string, object?> JobsArguments = new() { ["x-message-ttl"] = 24 * 60 * 60 * 1000 };
}
