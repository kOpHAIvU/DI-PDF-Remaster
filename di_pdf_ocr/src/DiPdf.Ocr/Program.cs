using DiPdf.Ocr;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

// `read <file.pdf>...` reads local files and prints accuracy and time per page: the phase 0 trial
// (docs/design/ocr-worker-spec.md, section 6). Without arguments the worker waits for jobs.
if (args is ["read", .. var files] && files.Length > 0)
    return await Trial.RunAsync(files, Settings.FromEnvironment());

var builder = Host.CreateApplicationBuilder(args);
builder.Logging.AddSimpleConsole(options =>
{
    options.SingleLine = true;
    options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss ";
});
builder.Services.AddSingleton(Settings.FromEnvironment());
builder.Services.AddSingleton(_ => new HttpClient { Timeout = TimeSpan.FromMinutes(2) });
builder.Services.AddSingleton<Downloader>();
builder.Services.AddSingleton<IOcrEngine, TesseractEngine>();
builder.Services.AddSingleton<FileReader>();
builder.Services.AddHostedService<JobConsumer>();
await builder.Build().RunAsync();
return 0;

internal static class Trial
{
    public static async Task<int> RunAsync(IEnumerable<string> files, Settings settings)
    {
        using var http = new HttpClient();
        var reader = new FileReader(new Downloader(http), new TesseractEngine(settings), NullLogger<FileReader>.Instance);
        foreach (var path in files)
        {
            var timings = new List<PageTiming>();
            var result = await reader.ReadBytesAsync("trial", Path.GetFileName(path), await File.ReadAllBytesAsync(path), timings,
                CancellationToken.None);
            Console.WriteLine($"{path}: {result.Status}{(result.Reason is null ? "" : $" ({result.Reason})")}, skipped {result.SkippedPages}");
            foreach (var page in timings)
                Console.WriteLine($"  page {page.Page}: {page.Elapsed.TotalSeconds:0.0} s, confidence {page.Confidence:0}{(page.Kept ? "" : " (dropped)")}");
            foreach (var page in result.Pages)
                Console.WriteLine($"  --- page {page.Page}\n{page.Text}");
        }
        return 0;
    }
}
