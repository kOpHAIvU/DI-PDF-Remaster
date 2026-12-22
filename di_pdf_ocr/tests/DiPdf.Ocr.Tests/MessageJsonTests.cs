using System.Text;

namespace DiPdf.Ocr.Tests;

public sealed class MessageJsonTests
{
    private static OcrJob? Read(string json) => MessageJson.ReadJob(Encoding.UTF8.GetBytes(json));

    [Theory]
    [InlineData("not json")]
    [InlineData("""{ "pattern": "ocr.finished", "data": { "jobId": "j", "fileId": "f", "url": "https://s3/x", "attempt": 1 } }""")]
    [InlineData("""{ "pattern": "ocr.requested", "data": { "jobId": "", "fileId": "f", "url": "https://s3/x", "attempt": 1 } }""")]
    [InlineData("""{ "pattern": "ocr.requested", "data": { "jobId": "j", "fileId": "f", "url": "file:///etc/passwd", "attempt": 1 } }""")]
    [InlineData("""{ "pattern": "ocr.requested", "data": { "jobId": "j", "fileId": "f", "url": "https://s3/x", "attempt": 0 } }""")]
    [InlineData("""{ "pattern": "ocr.requested" }""")]
    public void Rejects_what_is_not_a_job(string json) => Assert.Null(Read(json));

    [Fact]
    public void Leaves_reason_out_unless_failed()
    {
        var done = Encoding.UTF8.GetString(MessageJson.WriteResult(new OcrResult("j", "f", OcrStatus.NotNeeded, [], 0)));
        var failed = Encoding.UTF8.GetString(MessageJson.WriteResult(OcrResult.Failed("j", "f", FailReason.Damaged)));

        Assert.DoesNotContain("reason", done, StringComparison.Ordinal);
        Assert.Contains("\"reason\":\"damaged\"", failed, StringComparison.Ordinal);
    }
}
