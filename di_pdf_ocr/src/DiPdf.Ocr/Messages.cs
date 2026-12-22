using System.Text.Json;
using System.Text.Json.Serialization;

namespace DiPdf.Ocr;

/// <summary>
/// The JSON of docs/design/ocr-worker-design.md, section 2. NestJS wraps every message as <c>{ pattern, data }</c>;
/// samples both test suites read are in <c>di_pdf_ocr/contract/</c>.
/// </summary>
internal sealed record Envelope<T>(string Pattern, T Data);

internal sealed record OcrJob(string JobId, string FileId, string Url, int Attempt);

internal sealed record OcrPageText(int Page, string Text, double Confidence);

internal sealed record OcrResult(
    string JobId,
    string FileId,
    string Status,
    IReadOnlyList<OcrPageText> Pages,
    int SkippedPages,
    string? Reason = null)
{
    public static OcrResult Failed(string jobId, string fileId, string reason) =>
        new(jobId, fileId, OcrStatus.Failed, [], 0, reason);
}

internal static class OcrStatus
{
    public const string Done = "done";
    public const string NotNeeded = "not_needed";
    public const string NoText = "no_text";
    public const string Failed = "failed";
}

/// <summary>Why a job failed. The API retries <c>error</c>, <c>timeout</c> and <c>url_expired</c> (rule O3).</summary>
internal static class FailReason
{
    public const string Encrypted = "encrypted";
    public const string Damaged = "damaged";
    public const string TooLarge = "too_large";
    public const string Timeout = "timeout";
    public const string UrlExpired = "url_expired";
    public const string Error = "error";
}

internal static class Patterns
{
    public const string Job = "ocr.requested";
    public const string Result = "ocr.finished";
}

internal static class MessageJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    /// <summary>Reads an <c>ocr.requested</c> envelope; null when it is not one or a field is missing.</summary>
    public static OcrJob? ReadJob(ReadOnlySpan<byte> body)
    {
        Envelope<OcrJob>? envelope;
        try
        {
            envelope = JsonSerializer.Deserialize<Envelope<OcrJob>>(body, Options);
        }
        catch (JsonException)
        {
            return null;
        }

        var job = envelope?.Data;
        if (envelope?.Pattern != Patterns.Job || job is null) return null;
        if (string.IsNullOrEmpty(job.JobId) || string.IsNullOrEmpty(job.FileId) || job.Attempt < 1) return null;
        if (!Uri.TryCreate(job.Url, UriKind.Absolute, out var url) || (url.Scheme != Uri.UriSchemeHttps && url.Scheme != Uri.UriSchemeHttp))
            return null;
        return job;
    }

    public static byte[] WriteResult(OcrResult result) =>
        JsonSerializer.SerializeToUtf8Bytes(new Envelope<OcrResult>(Patterns.Result, result), Options);
}
