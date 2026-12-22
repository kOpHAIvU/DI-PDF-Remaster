using System.Runtime.Versioning;

// PDFium, which renders the pages, ships for these. The Docker image is Linux.
[assembly: SupportedOSPlatform("linux")]
[assembly: SupportedOSPlatform("windows")]
[assembly: SupportedOSPlatform("macos")]
