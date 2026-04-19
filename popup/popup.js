const siteEl = document.querySelector("#site");
const statusEl = document.querySelector("#status");
const downloadButton = document.querySelector("#download");
const copyButton = document.querySelector("#copy");

const SUPPORTED_URL_PATTERNS = [
  /^https:\/\/chatgpt\.com\//,
  /^https:\/\/chat\.openai\.com\//,
  /^https:\/\/claude\.ai\//,
  /^https:\/\/gemini\.google\.com\//,
  /^https:\/\/grok\.com\//,
  /^https:\/\/x\.com\/i\/grok/
];

let latestExport = null;

init();

downloadButton.addEventListener("click", async () => {
  const data = await getExport();
  if (!data) return;

  try {
    const blob = new Blob([data.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${data.filename}.md`;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`Downloaded ${data.messageCount} messages.`);
  } catch (error) {
    setStatus(`Download failed: ${error.message}`);
  }
});

copyButton.addEventListener("click", async () => {
  const data = await getExport();
  if (!data) return;

  try {
    await navigator.clipboard.writeText(data.markdown);
    setStatus(`Copied ${data.messageCount} messages.`);
  } catch (error) {
    setStatus(`Copy failed: ${error.message}`);
  }
});

async function init() {
  setBusy(true);
  const data = await getExport();
  setBusy(false);

  if (!data) return;
  siteEl.textContent = `${data.site} conversation found.`;
  setStatus(`${data.messageCount} messages ready.`);
}

async function getExport() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      throw new Error("No active tab found.");
    }

    if (!isSupportedUrl(tab.url || "")) {
      throw new Error("Open ChatGPT, Claude, Gemini, or Grok first.");
    }

    let response = await sendExportMessage(tab.id);
    if (!response?.ok && shouldInjectContentScript(response?.error)) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["src/content.js"]
      });
      response = await sendExportMessage(tab.id);
    }

    if (!response?.ok) {
      throw new Error(response?.error || "Unsupported page.");
    }

    latestExport = response.data;
    return response.data;
  } catch (error) {
    latestExport = null;
    siteEl.textContent = "No supported chat detected.";
    setStatus(error.message);
    return null;
  }
}

function setBusy(isBusy) {
  downloadButton.disabled = isBusy;
  copyButton.disabled = isBusy;
}

function setStatus(message) {
  statusEl.textContent = message;
}

function isSupportedUrl(url) {
  return SUPPORTED_URL_PATTERNS.some((pattern) => pattern.test(url));
}

async function sendExportMessage(tabId) {
  try {
    return await chrome.tabs.sendMessage(tabId, { type: "EXPORT_MARKDOWN" });
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

function shouldInjectContentScript(errorMessage = "") {
  return /receiving end does not exist|Could not establish connection/i.test(errorMessage);
}
