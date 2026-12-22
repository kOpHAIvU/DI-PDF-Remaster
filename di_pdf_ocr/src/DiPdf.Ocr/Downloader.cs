using System.Net;

namespace DiPdf.Ocr;

internal sealed class DownloadException(string reason, string message) : Exception(message)
{
    public string Reason { get; } = reason;
}

/// <summary>
/// Downloads the PDF from the job's presigned URL, at most <see cref="Limits.MaxDownloadBytes"/>. The URL is a
/// credential: it is never logged, and neither is anything that could contain it.
/// </summary>
internal sealed class Downloader(HttpClient http)
{
    public async Task<byte[]> GetAsync(string url, CancellationToken cancellationToken)
    {
        HttpResponseMessage response;
        try
        {
            response = await http.GetAsync(new Uri(url), HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        }
        catch (HttpRequestException error)
        {
            throw new DownloadException(FailReason.Error, $"Download failed: {error.HttpRequestError}");
        }

        using (response)
        {
            // S3 answers 403 once a presigned URL has expired.
            if (response.StatusCode == HttpStatusCode.Forbidden)
                throw new DownloadException(FailReason.UrlExpired, "The URL was refused (403)");
            if (!response.IsSuccessStatusCode)
                throw new DownloadException(FailReason.Error, $"Download answered {(int)response.StatusCode}");
            if (response.Content.Headers.ContentLength > Limits.MaxDownloadBytes)
                throw new DownloadException(FailReason.TooLarge, "The file is over the download limit");

            await using var body = await response.Content.ReadAsStreamAsync(cancellationToken);
            using var copy = new MemoryStream();
            var buffer = new byte[81_920];
            int read;
            while ((read = await body.ReadAsync(buffer, cancellationToken)) > 0)
            {
                if (copy.Length + read > Limits.MaxDownloadBytes)
                    throw new DownloadException(FailReason.TooLarge, "The file is over the download limit");
                copy.Write(buffer, 0, read);
            }
            return copy.ToArray();
        }
    }
}
