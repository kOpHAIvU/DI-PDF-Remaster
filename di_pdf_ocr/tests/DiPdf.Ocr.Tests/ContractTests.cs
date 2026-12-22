using System.Text.Json;
using System.Text.Json.Nodes;

namespace DiPdf.Ocr.Tests;

/// <summary>The samples in di_pdf_ocr/contract/, which the NestJS tests read too.</summary>
public sealed class ContractTests
{
    private static string Sample(string name) => File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "contract", name));

    public static TheoryData<string> Results() =>
        new(Directory.GetFiles(Path.Combine(AppContext.BaseDirectory, "contract"), "result-*.json").Select(Path.GetFileName)!);

    [Fact]
    public void Reads_the_job_sample()
    {
        var job = MessageJson.ReadJob(System.Text.Encoding.UTF8.GetBytes(Sample("job.json")));

        Assert.NotNull(job);
        Assert.Equal("65f0c0ffee0000000000abcd", job.FileId);
        Assert.Equal(1, job.Attempt);
        Assert.StartsWith("https://", job.Url, StringComparison.Ordinal);
    }

    [Theory]
    [MemberData(nameof(Results))]
    public void Writes_results_exactly_as_the_samples(string name)
    {
        var expected = JsonNode.Parse(Sample(name))!;
        var data = expected["data"]!;
        var result = new OcrResult(
            (string)data["jobId"]!,
            (string)data["fileId"]!,
            (string)data["status"]!,
            data["pages"]!.AsArray().Select(page => new OcrPageText((int)page!["page"]!, (string)page["text"]!, (double)page["confidence"]!)).ToList(),
            (int)data["skippedPages"]!,
            (string?)data["reason"]);

        var written = JsonNode.Parse(MessageJson.WriteResult(result))!;

        Assert.True(JsonNode.DeepEquals(expected, written), $"{name}:\n{written.ToJsonString(new JsonSerializerOptions { WriteIndented = true })}");
    }
}
