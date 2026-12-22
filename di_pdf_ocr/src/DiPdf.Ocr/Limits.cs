namespace DiPdf.Ocr;

/// <summary>Limits per file (docs/design/ocr-worker-design.md, section 2).</summary>
internal static class Limits
{
    /// <summary>The storage limit, so also the largest merged file.</summary>
    public const long MaxDownloadBytes = 5 * 1024 * 1024;

    /// <summary>Scanned pages read per file; the rest are counted in <c>skippedPages</c>.</summary>
    public const int MaxPages = 50;

    /// <summary>Same as the search index.</summary>
    public const int MaxPageChars = 20_000;

    public const int Dpi = 300;

    /// <summary>A page can declare a huge size and fill the memory, so its image is never bigger than this.</summary>
    public const double MaxPixels = 25_000_000;

    public static readonly TimeSpan PageTimeout = TimeSpan.FromSeconds(60);
    public static readonly TimeSpan FileTimeout = TimeSpan.FromMinutes(15);

    /// <summary>Rule O5: pages read with a lower mean confidence are dropped. Wrong words in search are worse than none.</summary>
    public const double MinConfidence = 50;
}
