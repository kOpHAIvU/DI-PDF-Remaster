using System.Diagnostics;

namespace DiPdf.Ocr;

internal interface IOcrEngine
{
    /// <summary>Reads one page image. Throws <see cref="TimeoutException"/> after <see cref="Limits.PageTimeout"/>.</summary>
    Task<PageReading> ReadAsync(byte[] png, CancellationToken cancellationToken);
}

/// <summary>
/// Runs the Tesseract command, not a library binding, so a page that hangs can be stopped by killing the process.
/// The image goes in on stdin and the TSV comes out on stdout: nothing is written to disk.
/// </summary>
internal sealed class TesseractEngine(Settings settings) : IOcrEngine
{
    public async Task<PageReading> ReadAsync(byte[] png, CancellationToken cancellationToken)
    {
        var start = new ProcessStartInfo(settings.TesseractPath)
        {
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
        };
        foreach (var argument in new[] { "stdin", "stdout", "-l", settings.Languages, "--psm", "3", "tsv" })
            start.ArgumentList.Add(argument);
        // One core per page, so the API next to it stays responsive.
        start.Environment["OMP_THREAD_LIMIT"] = "1";

        using var process = Process.Start(start) ?? throw new InvalidOperationException("Tesseract did not start");
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(Limits.PageTimeout);
        try
        {
            var output = process.StandardOutput.ReadToEndAsync(timeout.Token);
            var errors = process.StandardError.ReadToEndAsync(timeout.Token);
            await process.StandardInput.BaseStream.WriteAsync(png, timeout.Token);
            process.StandardInput.Close();
            await process.WaitForExitAsync(timeout.Token);
            if (process.ExitCode != 0)
                throw new InvalidOperationException($"Tesseract exited with {process.ExitCode}: {Shorten(await errors)}");
            return TesseractTsv.Parse(await output);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            Kill(process);
            throw new TimeoutException("Tesseract ran over the page time limit");
        }
        catch
        {
            Kill(process);
            throw;
        }
    }

    private static void Kill(Process process)
    {
        try
        {
            if (!process.HasExited) process.Kill(entireProcessTree: true);
        }
        catch (InvalidOperationException)
        {
            // Already gone.
        }
    }

    private static string Shorten(string text) => text.Length <= 200 ? text.Trim() : text[..200].Trim();
}
