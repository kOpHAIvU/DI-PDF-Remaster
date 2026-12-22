# DI-PDF MCP server

Lets the AI assistant you already use (Claude Desktop, Claude Code or any other [MCP](https://modelcontextprotocol.io)
client) search and read your DI-PDF documents: your own, those shared with you, starred ones and your folders. It
cites the file and page, with a link that opens DI-PDF there.

- **Read-only.** It can't change, share or delete anything.
- **Runs on your computer.** No hosting, no AI API key: it uses your own client and plan.
- **Only what you can open.** It sees exactly the files you can open in the app, nothing more.

> The text the assistant reads is sent to the AI provider you use with your client.

Design and decisions: [docs/design/mcp-server-spec.md](../docs/design/mcp-server-spec.md) and
[docs/design/mcp-server-design.md](../docs/design/mcp-server-design.md).

## 1. Create an access token

In DI-PDF, open the account menu (your avatar) → **Settings** → **Access tokens** → **Create token**. Give it a name
and pick how long it lasts. Copy the token, which starts with `dipdf_pat_`: it is shown only once. The dialog also gives
you a ready-to-paste configuration with the token filled in.

Works the same for accounts that sign in with Google. You can revoke a token from the same dialog at any time; changing
or resetting your password revokes all of them.

## 2. Install `uv`

The server runs with [`uv`](https://docs.astral.sh/uv/getting-started/installation/), which downloads Python and the
package for you.

- **macOS / Linux:** `curl -LsSf https://astral.sh/uv/install.sh | sh`
- **Windows (PowerShell):** `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`

## 3. Add it to your client

| Setting | Meaning |
|---|---|
| `DIPDF_TOKEN` | Your access token. Required |
| `DIPDF_API_URL` | The DI-PDF API address, for example `https://api.example.com/api`. Required. `http://` only for localhost |
| `DIPDF_APP_URL` | The app address used in links. Defaults to the live site |

### Claude Desktop

Settings → Developer → **Edit Config** opens `claude_desktop_config.json`. Add, then restart Claude Desktop:

```json
{
  "mcpServers": {
    "di-pdf": {
      "command": "uvx",
      "args": ["di-pdf-mcp"],
      "env": { "DIPDF_TOKEN": "dipdf_pat_…", "DIPDF_API_URL": "https://<api>/api" }
    }
  }
}
```

Until the package is published on PyPI, install it from GitHub instead:

```json
"args": ["--from", "git+https://github.com/kOpHAIvU/DI-PDF-Remaster#subdirectory=di_pdf_mcp", "di-pdf-mcp"]
```

### Claude Code

```bash
claude mcp add di-pdf --env DIPDF_TOKEN=dipdf_pat_… --env DIPDF_API_URL=https://<api>/api -- uvx di-pdf-mcp
```

### Try it

Ask, for example: *"Which of my PDFs mention the refund policy?"*, *"Summarise pages 1–5 of the contract a colleague shared
with me"*, or *"What did my colleagues comment on the Q3 report?"*

## Tools

| Tool | What it does |
|---|---|
| `search_documents` | Searches file names, PDF text and notes |
| `list_documents` | Lists recent, own (by folder), shared or starred files |
| `read_pages` | Reads the text of chosen pages, at most 20 pages and 40,000 characters per call |
| `find_in_document` | Finds words inside one PDF, ignoring case and Vietnamese accents |
| `list_annotations` | Lists notes and other annotations by page |
| `get_account` | Shows your name, storage used and the token's expiry |

Two limits are reported instead of guessed: when search covered file names only (`names_only`), and when a PDF is a
scan with no readable text (`no_text`). Scanned PDFs can't be read until OCR exists.

## Troubleshooting

| Message | What to do |
|---|---|
| "The DI-PDF access token is invalid, expired or revoked." | Create a new token and update `DIPDF_TOKEN` |
| "DI-PDF isn't responding." | The server may be waking up; try again in a minute. Check `DIPDF_API_URL` |
| "This file doesn't exist or you no longer have access to it." | The file was deleted, moved to Trash, or unshared |
| The client says the server failed to start | Run `uvx di-pdf-mcp` in a terminal: it prints what is missing |

Logs go to stderr (Claude Desktop: Settings → Developer → the server's logs). The token is never logged.

## Development

```bash
cd di_pdf_mcp
python -m venv .venv && .venv/bin/pip install -e ".[dev]"   # Windows: .venv\Scripts\pip
.venv/bin/ruff check . && .venv/bin/ruff format --check .
.venv/bin/pytest
```

Text is extracted on your computer with PDFium (`pypdfium2`), cached in memory for the last 10 files, and never
written to disk. Access is checked with the API on every call, so a file you lose access to can't be read again.
