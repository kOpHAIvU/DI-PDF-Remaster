using Microsoft.Extensions.Logging.Abstractions;

namespace DiPdf.Ocr.Tests;

public sealed class FileReaderTests
{
    private static FileReader Reader(IOcrEngine engine, HttpClient? http = null) =>
        new(new Downloader(http ?? new HttpClient()), engine, NullLogger<FileReader>.Instance);

    private static readonly FakeEngine Sure = new(_ => new PageReading("Hợp đồng", 88));

    [Fact]
    public async Task A_pdf_with_text_on_every_page_needs_nothing()
    {
        var engine = new FakeEngine(_ => new PageReading("x", 90));
        var result = await Reader(engine).ReadBytesAsync("j", "f", SamplePdfs.Build("text:A", "text:B"), null, TestContext.Current.CancellationToken);

        Assert.Equal(OcrStatus.NotNeeded, result.Status);
        Assert.Equal(0, engine.Calls);
    }

    [Fact]
    public async Task Reads_only_the_scanned_pages_of_a_mixed_pdf()
    {
        var engine = new FakeEngine(_ => new PageReading("Hợp đồng", 88));
        var result = await Reader(engine).ReadBytesAsync("j", "f", SamplePdfs.Build("text:A", "scan:B", "text:C"), null, TestContext.Current.CancellationToken);

        Assert.Equal(OcrStatus.Done, result.Status);
        Assert.Equal(1, engine.Calls);
        var page = Assert.Single(result.Pages);
        Assert.Equal(2, page.Page);
        Assert.Equal("Hợp đồng", page.Text);
        Assert.Equal(88, page.Confidence);
    }

    [Fact]
    public async Task Drops_pages_read_with_low_confidence()
    {
        var engine = new FakeEngine(call => new PageReading("words", call == 1 ? 49.9 : 50));
        var result = await Reader(engine).ReadBytesAsync("j", "f", SamplePdfs.Build("blank", "blank"), null, TestContext.Current.CancellationToken);

        Assert.Equal(OcrStatus.Done, result.Status);
        Assert.Equal([2], result.Pages.Select(page => page.Page));
    }

    [Fact]
    public async Task Nothing_readable_is_no_text()
    {
        var engine = new FakeEngine(_ => new PageReading("", 0));
        var result = await Reader(engine).ReadBytesAsync("j", "f", SamplePdfs.Build("blank"), null, TestContext.Current.CancellationToken);

        Assert.Equal(OcrStatus.NoText, result.Status);
        Assert.Empty(result.Pages);
    }

    [Fact]
    public async Task Reads_at_most_50_pages_and_counts_the_rest()
    {
        var engine = new FakeEngine(_ => new PageReading("x", 90));
        var pdf = SamplePdfs.Build(Enumerable.Repeat("blank", Limits.MaxPages + 3).ToArray());
        var result = await Reader(engine).ReadBytesAsync("j", "f", pdf, null, TestContext.Current.CancellationToken);

        Assert.Equal(Limits.MaxPages, engine.Calls);
        Assert.Equal(Limits.MaxPages, result.Pages.Count);
        Assert.Equal(3, result.SkippedPages);
    }

    [Fact]
    public async Task A_page_that_runs_over_is_skipped()
    {
        var engine = new FakeEngine(call => call == 1 ? throw new TimeoutException() : new PageReading("ok", 90));
        var result = await Reader(engine).ReadBytesAsync("j", "f", SamplePdfs.Build("blank", "blank"), null, TestContext.Current.CancellationToken);

        Assert.Equal([2], result.Pages.Select(page => page.Page));
        Assert.Equal(1, result.SkippedPages);
    }

    [Fact]
    public async Task Cuts_long_text_to_the_index_limit()
    {
        var engine = new FakeEngine(_ => new PageReading(new string('a', Limits.MaxPageChars + 10), 90));
        var result = await Reader(engine).ReadBytesAsync("j", "f", SamplePdfs.Build("blank"), null, TestContext.Current.CancellationToken);

        Assert.Equal(Limits.MaxPageChars, Assert.Single(result.Pages).Text.Length);
    }

    [Fact]
    public async Task A_damaged_download_fails_as_damaged()
    {
        var http = FakeHandler.Client(System.Net.HttpStatusCode.OK, "garbage"u8.ToArray());
        var result = await Reader(Sure, http).ReadAsync(new OcrJob("j", "f", "https://s3.example/x", 1), TestContext.Current.CancellationToken);

        Assert.Equal(OcrStatus.Failed, result.Status);
        Assert.Equal(FailReason.Damaged, result.Reason);
    }

    [Fact]
    public async Task Downloads_and_reads_a_scan()
    {
        var http = FakeHandler.Client(System.Net.HttpStatusCode.OK, SamplePdfs.Build("scan:x"));
        var result = await Reader(Sure, http).ReadAsync(new OcrJob("job-1", "file-1", "https://s3.example/x", 1), TestContext.Current.CancellationToken);

        Assert.Equal(("job-1", "file-1", OcrStatus.Done), (result.JobId, result.FileId, result.Status));
    }
}
