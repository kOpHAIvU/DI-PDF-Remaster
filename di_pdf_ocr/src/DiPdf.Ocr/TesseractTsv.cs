using System.Globalization;
using System.Text;

namespace DiPdf.Ocr;

internal sealed record PageReading(string Text, double Confidence);

/// <summary>Reads Tesseract's <c>tsv</c> output: the words in reading order and their mean confidence.</summary>
internal static class TesseractTsv
{
    private const int WordLevel = 5;
    private const int Columns = 12;

    public static PageReading Parse(string tsv)
    {
        var text = new StringBuilder();
        var confidences = new List<double>();
        (string Block, string Paragraph, string Line)? lastLine = null;

        foreach (var row in tsv.Split('\n'))
        {
            var cells = row.TrimEnd('\r').Split('\t');
            if (cells.Length < Columns || !int.TryParse(cells[0], out var level) || level != WordLevel) continue;
            if (!double.TryParse(cells[10], NumberStyles.Float, CultureInfo.InvariantCulture, out var confidence) || confidence < 0)
                continue;
            var word = cells[11].Trim();
            if (word.Length == 0) continue;

            var line = (cells[2], cells[3], cells[4]);
            if (lastLine is not null) text.Append(lastLine == line ? ' ' : '\n');
            text.Append(word);
            lastLine = line;
            confidences.Add(confidence);
        }

        return new PageReading(text.ToString(), confidences.Count == 0 ? 0 : confidences.Average());
    }
}
