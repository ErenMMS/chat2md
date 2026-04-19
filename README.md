# AI Chatbot Markdown Exporter

Export conversations from popular LLM web apps as clean Markdown.

This is a lightweight Manifest V3 browser extension for people who want to save AI chats into notes, documentation, GitHub issues, Obsidian vaults, or any Markdown-based workflow.

## Supported Sites

- ChatGPT: `chatgpt.com`, `chat.openai.com`
- Claude: `claude.ai`
- Gemini: `gemini.google.com`
- Grok: `grok.com`, `x.com/i/grok`

## Features

- Export the current conversation as `.md`
- Copy the current conversation as Markdown
- Preserve common formatting:
  - headings
  - paragraphs
  - lists
  - links
  - code blocks
  - tables
  - blockquotes
- Local-only parsing; no server, analytics, or tracking
- Simple adapter structure for adding new LLM sites

## Output Format

Exports only the chat turns:

```md
## User

Message text

## Assistant

Response text
```

No metadata header is added by default.

## Install for Development

Chrome or Edge:

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this repository folder.
5. Open a supported chat page.
6. Click the extension icon.
7. Choose **Download .md** or **Copy Markdown**.

After changing extension files, reload the extension from `chrome://extensions` and reload the chat page.

## Package

On Windows PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\package.ps1
```

This creates:

```text
dist/ai-chatbot-markdown-exporter.zip
```

## Project Structure

```text
manifest.json          Extension manifest
popup/                 Popup UI
src/content.js         Site adapters and Markdown conversion
scripts/package.ps1    Release zip helper
PRIVACY.md             Privacy statement
RELEASE_CHECKLIST.md   Manual release checklist
```

## Development Notes

LLM web apps frequently change their DOM. Site-specific selectors live in `src/content.js` inside `SITE_ADAPTERS`.

When a site breaks:

1. Inspect the page DOM.
2. Update the relevant adapter selectors.
3. Run:

```powershell
Get-Content -Raw -LiteralPath 'manifest.json' | ConvertFrom-Json | Out-Null
node --check popup/popup.js
node --check src/content.js
```

4. Reload the extension and test on the target site.

## Privacy

All parsing happens locally in the browser. Conversation text is never sent to a remote server by this extension.

See [PRIVACY.md](PRIVACY.md).

## Contributing

Issues and pull requests are welcome. Useful contributions include:

- selector fixes for supported sites
- adapters for new LLM web apps
- Markdown conversion improvements
- browser compatibility fixes

Keep changes focused and include the site/browser you tested.

## License

MIT. See [LICENSE](LICENSE).
