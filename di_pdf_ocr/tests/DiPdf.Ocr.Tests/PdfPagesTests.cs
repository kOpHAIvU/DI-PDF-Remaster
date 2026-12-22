namespace DiPdf.Ocr.Tests;

public sealed class PdfPagesTests
{
    [Fact]
    public void Tells_text_pages_from_scanned_ones()
    {
        var pages = PdfPages.Inspect(SamplePdfs.Build("text:Hello", "scan:Hello", "blank"));

        Assert.Equal([true, false, false], pages.Select(page => page.HasText));
        Assert.Equal([1, 2, 3], pages.Select(page => page.Number));
    }

    [Fact]
    public void Bytes_that_are_not_a_pdf_are_damaged()
    {
        var error = Assert.Throws<PdfUnreadableException>(() => PdfPages.Inspect("not a pdf at all"u8.ToArray()));

        Assert.Equal(FailReason.Damaged, error.Reason);
    }

    [Fact]
    public void Renders_an_a4_page_at_300_dpi()
    {
        Assert.Equal(300, PdfPages.DpiFor(595, 842));
    }

    [Fact]
    public void Lowers_the_dpi_of_a_huge_page_to_stay_under_25_megapixels()
    {
        var dpi = PdfPages.DpiFor(14_400, 14_400);
        var pixels = Math.Pow(14_400 / 72.0 * dpi, 2);

        Assert.InRange(dpi, 1, 299);
        Assert.True(pixels <= Limits.MaxPixels);
    }

    [Fact]
    public void Renders_a_page_to_png()
    {
        var png = PdfPages.RenderPng(SamplePdfs.Build("scan:Hello"), 1, 72);

        Assert.Equal([0x89, (byte)'P', (byte)'N', (byte)'G'], png.Take(4));
    }
}
