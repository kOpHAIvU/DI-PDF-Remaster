namespace DiPdf.Ocr.Tests;

public sealed class TesseractTsvTests
{
    private const string Header = "level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext";

    private static string Row(int level, int block, int line, double conf, string text) =>
        $"{level}\t1\t{block}\t1\t{line}\t1\t0\t0\t10\t10\t{conf.ToString(System.Globalization.CultureInfo.InvariantCulture)}\t{text}";

    [Fact]
    public void Joins_words_by_line_and_averages_their_confidence()
    {
        var tsv = string.Join('\n',
            Header,
            Row(1, 0, 0, -1, ""),
            Row(4, 1, 1, -1, ""),
            Row(5, 1, 1, 90, "Hợp"),
            Row(5, 1, 1, 80, "đồng"),
            Row(5, 1, 2, 70.5, "Số"),
            Row(5, 1, 2, -1, " "),
            Row(5, 2, 1, 95.5, "12"));

        var reading = TesseractTsv.Parse(tsv);

        Assert.Equal("Hợp đồng\nSố\n12", reading.Text);
        Assert.Equal(84, reading.Confidence);
    }

    [Fact]
    public void An_empty_page_has_no_text_and_no_confidence()
    {
        var reading = TesseractTsv.Parse(Header + "\n" + Row(1, 0, 0, -1, ""));

        Assert.Equal("", reading.Text);
        Assert.Equal(0, reading.Confidence);
    }
}
