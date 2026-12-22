using System.Diagnostics;
using Microsoft.Extensions.Logging.Abstractions;

namespace DiPdf.Ocr.Tests;

/// <summary>Runs the real Tesseract. Skipped where it is not installed; the Docker image build always runs it.</summary>
public sealed class TesseractTests
{
    private static readonly Settings Settings = new(new Uri("amqp://localhost"), "vie+eng", "tesseract");

    private static bool Installed()
    {
        try
        {
            using var process = Process.Start(new ProcessStartInfo("tesseract", "--list-langs") { RedirectStandardOutput = true, RedirectStandardError = true });
            process!.WaitForExit();
            return process.ExitCode == 0 && process.StandardOutput.ReadToEnd().Contains("vie", StringComparison.Ordinal);
        }
        catch (System.ComponentModel.Win32Exception)
        {
            return false;
        }
    }

    [Fact]
    public async Task Reads_a_scanned_page_of_a_mixed_pdf()
    {
        Assert.SkipUnless(Installed(), "Tesseract with Vietnamese data is not installed");
        var reader = new FileReader(new Downloader(new HttpClient()), new TesseractEngine(Settings), NullLogger<FileReader>.Instance);

        var result = await reader.ReadBytesAsync("j", "f", SamplePdfs.Build("text:Cover page", "scan:CONTRACT 2026"), null,
            TestContext.Current.CancellationToken);

        Assert.Equal(OcrStatus.Done, result.Status);
        var page = Assert.Single(result.Pages);
        Assert.Equal(2, page.Page);
        Assert.Contains("CONTRACT", page.Text, StringComparison.Ordinal);
        Assert.InRange(page.Confidence, Limits.MinConfidence, 100);
    }
}
