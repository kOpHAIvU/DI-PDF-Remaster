# The OCR worker (docs/design/ocr-worker-design.md). Targets:
#   test   runs every test, the Tesseract ones included    docker build --target test .
#   final  the worker (default)                            docker build -t di_pdf_ocr .
# Run it as a non-root user with a read-only file system, memory and CPU limits, and no database or S3 credentials
# (docker-compose.yml, profile "ocr").

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
RUN apt-get update \
    && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng tesseract-ocr-vie \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /src
COPY global.json Directory.Build.props .editorconfig DiPdf.Ocr.sln ./
COPY src/DiPdf.Ocr/DiPdf.Ocr.csproj src/DiPdf.Ocr/
COPY tests/DiPdf.Ocr.Tests/DiPdf.Ocr.Tests.csproj tests/DiPdf.Ocr.Tests/
RUN dotnet restore
COPY . .

FROM build AS test
RUN dotnet test --no-restore

FROM build AS publish
RUN dotnet publish src/DiPdf.Ocr/DiPdf.Ocr.csproj -c Release -o /app --no-restore -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/runtime:10.0 AS final
RUN apt-get update \
    && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng tesseract-ocr-vie \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=publish /app .
# The `app` user (uid 1654) comes with the .NET images.
USER app
ENV DOTNET_gcServer=0 \
    OCR_LANGUAGES=vie+eng
ENTRYPOINT ["dotnet", "DiPdf.Ocr.dll"]
