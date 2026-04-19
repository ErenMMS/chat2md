# Release Checklist

Use this before packaging a release.

1. Reload the extension from `chrome://extensions`.
2. Test export on:
   - ChatGPT: `chatgpt.com`
   - Claude: `claude.ai`
   - Gemini: `gemini.google.com`
   - Grok: `grok.com`
3. Confirm output contains only `## User` / `## Assistant` sections and chat text.
4. Confirm **Copy Markdown** writes the same content as **Download .md**.
5. Run local checks:

```powershell
Get-Content -Raw -LiteralPath 'manifest.json' | ConvertFrom-Json | Out-Null
node --check popup/popup.js
node --check src/content.js
```

6. Package the folder contents without local test exports or temporary files.

Optional packaging command:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\package.ps1
```
