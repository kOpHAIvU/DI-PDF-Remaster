using System.Diagnostics;
using Microsoft.Extensions.Logging;

namespace DiPdf.Ocr;

/// <summary>Per page of a trial run: how long it took and how sure Tesseract was.</summary>
internal sealed record PageTiming(int Page, TimeSpan Elapsed, double Confidence, bool Kept);

/// <summary>
/// Turns one PDF into an <see cref="OcrResult"/>: pages that already have text are skipped, at most
/// <see cref="Limits.MaxPages"/> scanned pages are rendered and read, and pages read with low confidence are dropped.
/// </summary>
internal sealed class FileReader(Downloader downloader, IOcrEngine engine, ILogger<FileReader> logger)
{
    public async Task<OcrResult> ReadAsync(OcrJob job, CancellationToken cancellationToken)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(Limits.FileTimeout);
        try
        {
            var pdf = await downloader.GetAsync(job.Url, timeout.Token);
            return await ReadBytesAsync(job.JobId, job.FileId, pdf, null, timeout.Token);
        }
        catch (DownloadException error)
        {
            logger.LogWarning("File {FileId}: {Message}", job.FileId, error.Message);
            return OcrResult.Failed(job.JobId, job.FileId, error.Reason);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("File {FileId}: ran over the file time limit", job.FileId);
            return OcrResult.Failed(job.JobId, job.FileId, FailReason.Timeout);
        }
        catch (Exception error) when (error is not OperationCanceledException)
        {
            logger.LogError("File {FileId}: {Type}: {Message}", job.FileId, error.GetType().Name, error.Message);
            return OcrResult.Failed(job.JobId, job.FileId, FailReason.Error);
        }
    }

    public async Task<OcrResult> ReadBytesAsync(
        string jobId,
        string fileId,
        byte[] pdf,
        ICollection<PageTiming>? timings,
        CancellationToken cancellationToken)
    {
        IReadOnlyList<PageInfo> pages;
        try
        {
            pages = PdfPages.Inspect(pdf);
        }
        catch (PdfUnreadableException error)
        {
            logger.LogWarning("File {FileId}: {Reason} ({Type})", fileId, error.Reason, error.InnerException?.GetType().Name);
            return OcrResult.Failed(jobId, fileId, error.Reason);
        }

        var scanned = pages.Where(page => !page.HasText).ToList();
        if (scanned.Count == 0) return new OcrResult(jobId, fileId, OcrStatus.NotNeeded, [], 0);

        var skipped = Math.Max(0, scanned.Count - Limits.MaxPages);
        var read = new List<OcrPageText>();
        foreach (var page in scanned.Take(Limits.MaxPages))
        {
            var clock = Stopwatch.StartNew();
            PageReading reading;
            try
            {
                var png = PdfPages.RenderPng(pdf, page.Number, PdfPages.DpiFor(page.WidthPoints, page.HeightPoints));
                reading = await engine.ReadAsync(png, cancellationToken);
            }
            catch (TimeoutException)
            {
                logger.LogWarning("File {FileId} page {Page}: ran over the page time limit", fileId, page.Number);
                skipped++;
                continue;
            }

            var kept = reading.Confidence >= Limits.MinConfidence && reading.Text.Length > 0;
            timings?.Add(new PageTiming(page.Number, clock.Elapsed, reading.Confidence, kept));
            if (kept)
            {
                var text = reading.Text.Length > Limits.MaxPageChars ? reading.Text[..Limits.MaxPageChars] : reading.Text;
                read.Add(new OcrPageText(page.Number, text, Math.Round(reading.Confidence, 1)));
            }
        }

        return read.Count == 0
            ? new OcrResult(jobId, fileId, OcrStatus.NoText, [], skipped)
            : new OcrResult(jobId, fileId, OcrStatus.Done, read, skipped);
    }
}
