using System.Net;

namespace DiPdf.Ocr.Tests;

internal sealed class FakeEngine(Func<int, PageReading> read) : IOcrEngine
{
    public int Calls { get; private set; }

    public Task<PageReading> ReadAsync(byte[] png, CancellationToken cancellationToken)
    {
        Calls++;
        return Task.FromResult(read(Calls));
    }
}

internal sealed class FakeHandler(Func<HttpResponseMessage> respond) : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
        Task.FromResult(respond());

    public static HttpClient Client(HttpStatusCode status, byte[]? body = null, bool withLength = true)
    {
        return new HttpClient(new FakeHandler(() =>
        {
            var content = new StreamContent(new MemoryStream(body ?? []));
            if (withLength) content.Headers.ContentLength = body?.Length ?? 0;
            return new HttpResponseMessage(status) { Content = content };
        }));
    }
}
