using PDFtoImage;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Exceptions;

namespace DiPdf.Ocr;

internal sealed record PageInfo(int Number, bool HasText, double WidthPoints, double HeightPoints);

internal sealed class PdfUnreadableException(string reason, Exception inner) : Exception(reason, inner)
{
    public string Reason { get; } = reason;
}

/// <summary>Which pages need OCR, and rendering them to images (PdfPig reads, PDFium renders).</summary>
internal static class PdfPages
{
    private const double PointsPerInch = 72;

    /// <summary>Every page, and whether it already has text. Throws <see cref="PdfUnreadableException"/>.</summary>
    public static IReadOnlyList<PageInfo> Inspect(byte[] pdf)
    {
        try
        {
            using var document = PdfDocument.Open(pdf);
            var pages = new List<PageInfo>(document.NumberOfPages);
            for (var number = 1; number <= document.NumberOfPages; number++)
            {
                var page = document.GetPage(number);
                var hasText = page.Letters.Any(letter => !string.IsNullOrWhiteSpace(letter.Value));
                pages.Add(new PageInfo(number, hasText, page.Width, page.Height));
            }
            return pages;
        }
        catch (PdfDocumentEncryptedException error)
        {
            throw new PdfUnreadableException(FailReason.Encrypted, error);
        }
        catch (Exception error) when (error is not OutOfMemoryException)
        {
            throw new PdfUnreadableException(FailReason.Damaged, error);
        }
    }

    /// <summary>300 DPI, lowered so the image stays under <see cref="Limits.MaxPixels"/>.</summary>
    public static int DpiFor(double widthPoints, double heightPoints)
    {
        var width = Math.Max(widthPoints, 1) / PointsPerInch;
        var height = Math.Max(heightPoints, 1) / PointsPerInch;
        var pixelsAtDpi = width * height * Limits.Dpi * Limits.Dpi;
        if (pixelsAtDpi <= Limits.MaxPixels) return Limits.Dpi;
        return Math.Max(1, (int)Math.Floor(Math.Sqrt(Limits.MaxPixels / (width * height))));
    }

    /// <summary>One page as a PNG, without annotations or form fields.</summary>
    public static byte[] RenderPng(byte[] pdf, int pageNumber, int dpi)
    {
        using var image = new MemoryStream();
        Conversion.SavePng(image, pdf, pageNumber - 1, options: new RenderOptions(Dpi: dpi, WithAnnotations: false, WithFormFill: false));
        return image.ToArray();
    }
}
