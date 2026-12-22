namespace DiPdf.Ocr;

/// <summary>Read from the environment. The worker has no database or S3 credentials, only the broker's.</summary>
internal sealed record Settings(Uri RabbitMqUrl, string Languages, string TesseractPath)
{
    public static Settings FromEnvironment() => new(
        new Uri(Environment.GetEnvironmentVariable("RABBITMQ_URL") is { Length: > 0 } url ? url : "amqp://guest:guest@localhost:5672"),
        Environment.GetEnvironmentVariable("OCR_LANGUAGES") is { Length: > 0 } languages ? languages : "vie+eng",
        Environment.GetEnvironmentVariable("TESSERACT_PATH") is { Length: > 0 } path ? path : "tesseract");
}
