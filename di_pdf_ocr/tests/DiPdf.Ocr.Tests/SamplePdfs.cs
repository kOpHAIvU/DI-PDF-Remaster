using SkiaSharp;
using UglyToad.PdfPig.Core;
using UglyToad.PdfPig.Fonts.Standard14Fonts;
using UglyToad.PdfPig.Writer;

namespace DiPdf.Ocr.Tests;

/// <summary>PDFs built in memory, so the tests need no binary fixtures.</summary>
internal static class SamplePdfs
{
    private const double A4Width = 595;
    private const double A4Height = 842;

    /// <summary>One page per entry: <c>"text:..."</c> has a text layer, <c>"scan:..."</c> is an image of the words, <c>"blank"</c> is empty.</summary>
    public static byte[] Build(params string[] pages)
    {
        var builder = new PdfDocumentBuilder();
        var font = builder.AddStandard14Font(Standard14Font.Helvetica);
        foreach (var spec in pages)
        {
            var page = builder.AddPage(A4Width, A4Height);
            if (spec.StartsWith("text:", StringComparison.Ordinal))
                page.AddText(spec["text:".Length..], 14, new PdfPoint(72, 720), font);
            else if (spec.StartsWith("scan:", StringComparison.Ordinal))
                page.AddPng(ImageOfText(spec["scan:".Length..]), new PdfRectangle(36, 600, 559, 760));
        }
        return builder.Build();
    }

    /// <summary>Black words on white, large enough for Tesseract to read reliably.</summary>
    public static byte[] ImageOfText(string text)
    {
        using var bitmap = new SKBitmap(2200, 640);
        using var canvas = new SKCanvas(bitmap);
        canvas.Clear(SKColors.White);
        using var font = new SKFont(SKTypeface.Default, 96);
        using var paint = new SKPaint { Color = SKColors.Black, IsAntialias = true };
        canvas.DrawText(text, 60, 360, SKTextAlign.Left, font, paint);
        using var image = SKImage.FromBitmap(bitmap);
        using var png = image.Encode(SKEncodedImageFormat.Png, 100);
        return png.ToArray();
    }
}
