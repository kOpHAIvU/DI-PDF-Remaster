using System.Net;

namespace DiPdf.Ocr.Tests;

public sealed class DownloaderTests
{
    private static async Task<string> FailureOf(HttpClient http)
    {
        var error = await Assert.ThrowsAsync<DownloadException>(() =>
            new Downloader(http).GetAsync("https://s3.example/x?X-Amz-Signature=secret", TestContext.Current.CancellationToken));
        Assert.DoesNotContain("secret", error.Message, StringComparison.Ordinal);
        return error.Reason;
    }

    [Fact]
    public async Task An_expired_url_is_url_expired() =>
        Assert.Equal(FailReason.UrlExpired, await FailureOf(FakeHandler.Client(HttpStatusCode.Forbidden)));

    [Fact]
    public async Task A_server_error_is_retryable() =>
        Assert.Equal(FailReason.Error, await FailureOf(FakeHandler.Client(HttpStatusCode.InternalServerError)));

    [Fact]
    public async Task A_declared_size_over_5_mb_is_too_large() =>
        Assert.Equal(FailReason.TooLarge, await FailureOf(FakeHandler.Client(HttpStatusCode.OK, new byte[Limits.MaxDownloadBytes + 1])));

    [Fact]
    public async Task An_undeclared_size_over_5_mb_is_too_large() =>
        Assert.Equal(FailReason.TooLarge, await FailureOf(FakeHandler.Client(HttpStatusCode.OK, new byte[Limits.MaxDownloadBytes + 1], withLength: false)));

    [Fact]
    public async Task Returns_the_bytes()
    {
        var bytes = await new Downloader(FakeHandler.Client(HttpStatusCode.OK, [1, 2, 3])).GetAsync("https://s3.example/x", TestContext.Current.CancellationToken);

        Assert.Equal([1, 2, 3], bytes);
    }
}
