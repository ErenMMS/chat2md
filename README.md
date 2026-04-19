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
