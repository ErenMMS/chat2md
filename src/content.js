(() => {
if (globalThis.__AI_CHATBOT_MARKDOWN_EXPORTER_LOADED__) {
  return;
}
globalThis.__AI_CHATBOT_MARKDOWN_EXPORTER_LOADED__ = true;

const SITE_ADAPTERS = [
  {
    site: "ChatGPT",
    hostnames: ["chatgpt.com", "chat.openai.com"],
    messageSelector: "[data-message-author-role]",
    getRole: (node) => node.getAttribute("data-message-author-role"),
    getBody: (node) => node.querySelector(".markdown") || node
  },
  {
    site: "Claude",
    hostnames: ["claude.ai"],
    messageSelector: [
      "[data-testid='user-message']",
      "[data-testid='assistant-message']",
      "[data-testid='message']",
      "[data-is-streaming]",
      ".font-claude-message",
      "[class*='font-claude-message']",
      ".prose",
      "[class*='prose']"
    ].join(", "),
    getRole: (node, index) => {
      const testId = node.getAttribute("data-testid") || "";
      const className = String(node.className || "");
      if (testId.includes("user")) return "user";
      if (testId.includes("assistant") || testId === "message") return "assistant";
      if (node.hasAttribute("data-is-streaming")) return "assistant";
      if (className.includes("font-claude-message") || className.includes("prose")) return "assistant";
      return index % 2 === 0 ? "user" : "assistant";
    },
    getBody: (node) => node
  },
  {
    site: "Gemini",
    hostnames: ["gemini.google.com"],
    messageSelector: "user-query, model-response, .user-query, .model-response",
    getRole: (node) => {
      const name = node.tagName.toLowerCase();
      const classes = node.className || "";
      if (name.includes("user") || String(classes).includes("user-query")) return "user";
      return "assistant";
    },
    getBody: (node) => node.querySelector(".markdown, message-content, .response-content") || node
  },
  {
    site: "Grok",
    hostnames: ["grok.com", "x.com"],
    collectMessages: collectGrokMessages
  }
];

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "EXPORT_MARKDOWN") return false;

  try {
    const data = exportCurrentConversation();
    sendResponse({ ok: true, data });
  } catch (error) {
    sendResponse({ ok: false, error: error.message });
  }

  return false;
});

function exportCurrentConversation() {
  const adapter = getAdapter();
  if (!adapter) {
    throw new Error("Open ChatGPT, Claude, Gemini, or Grok chat first.");
  }

  const messages = collectMessages(adapter);
  if (!messages.length) {
    throw new Error(`${adapter.site} chat messages not found.`);
  }

  const title = getConversationTitle(adapter.site);
  const exportedAt = new Date().toISOString();
  const markdown = buildMarkdown(messages);

  return {
    site: adapter.site,
    title,
    exportedAt,
    messageCount: messages.length,
    filename: slugify(`${adapter.site}-${title}`),
    markdown
  };
}

function getAdapter() {
  const hostname = window.location.hostname;
  return SITE_ADAPTERS.find((adapter) => adapter.hostnames.includes(hostname));
}

function collectMessages(adapter) {
  if (adapter.collectMessages) {
    return adapter.collectMessages();
  }

  const nodes = getTopLevelNodes(Array.from(document.querySelectorAll(adapter.messageSelector)));

  return dedupeMessages(nodes
    .map((node, index) => {
      const role = normalizeRole(adapter.getRole(node, index));
      const body = adapter.getBody(node);
      const content = cleanConversationText(htmlToMarkdown(body), adapter.site).trim();
      return { role, content };
    })
    .filter((message) => message.role && isUsefulText(message.content)));
}

function collectGrokMessages() {
  const strategies = [
    () => Array.from(document.querySelectorAll(".message-bubble, [class*='message-bubble']")),
    () => Array.from(document.querySelectorAll(".response-content-markdown")).map((node) => node.closest(".message-bubble") || node),
    () => Array.from(document.querySelectorAll("div[dir='ltr']")).filter((node) => {
      const text = node.innerText?.trim() || "";
      return text.length > 10 && text.length < 50000;
    })
  ];

  let nodes = [];
  for (const strategy of strategies) {
    nodes = getTopLevelNodes(strategy()).filter((node) => isUsefulText(node.innerText || node.textContent || ""));
    if (nodes.length) break;
  }

  const messages = nodes.map((node, index) => {
    const role = detectGrokRole(node, index, nodes);
    const body = node.querySelector(".response-content-markdown") || node;
    return {
      role,
      content: cleanConversationText(htmlToMarkdown(body), "Grok").trim()
    };
  });

  return dedupeMessages(messages.filter((message) => isUsefulText(message.content)));
}

function detectGrokRole(node, index, allNodes) {
  const className = String(node.className || "");
  const text = node.innerText?.trim() || node.textContent?.trim() || "";

  if (className.includes("bg-surface-l1") || node.querySelector("[class*='bg-surface-l1']")) return "user";
  if (className.includes("max-w-none") || node.querySelector(".response-content-markdown")) return "assistant";

  const prevText = allNodes[index - 1]?.innerText?.trim() || "";
  if (index === 0) return "user";
  if (text.length > 250 && prevText.length < 250) return "assistant";
  if (text.length < 120 && /[?]$|^(hi|hello|hey|can you|please|help|i want|i need|ok|yes|no|thanks)/i.test(text)) return "user";
  return index % 2 === 0 ? "user" : "assistant";
}

function getTopLevelNodes(nodes) {
  return nodes.filter((node, index) => {
    if (!node?.textContent?.trim()) return false;
    return !nodes.some((other, otherIndex) => otherIndex !== index && other.contains(node));
  });
}

function dedupeMessages(messages) {
  const seen = new Set();
  return messages.filter((message) => {
    const key = `${message.role}:${message.content}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function isUsefulText(text) {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  if (normalized.length < 2) return false;
  if (/^(copy|copied|retry|share|edit|delete|run|stop|send|more)$/i.test(normalized)) return false;
  return true;
}

function cleanConversationText(text, site) {
  let cleaned = String(text || "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (site === "Gemini") {
    cleaned = cleaned
      .replace(/^Siz \u015funu dediniz:\s*/i, "")
      .replace(/^Gemini \u015funu dedi:\s*/i, "");
  }

  if (site === "Grok") {
    cleaned = cleaned
      .replace(/^(Grok|You|User|Human)\s*\n+/i, "")
      .replace(/^(Copy|Share|Retry|Edit)\s*$/gim, "")
      .trim();
  }

  return cleaned;
}

function buildMarkdown(messages) {
  const body = messages.flatMap((message) => [
    `## ${formatRole(message.role)}`,
    "",
    message.content,
    ""
  ]);

  return body.join("\n").replace(/\n{4,}/g, "\n\n\n").trim() + "\n";
}

function htmlToMarkdown(root) {
  const clone = root.cloneNode(true);
  removeNoise(clone);
  return nodeToMarkdown(clone).replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n");
}

function removeNoise(root) {
  root.querySelectorAll("button, svg, style, script, noscript, [aria-hidden='true']").forEach((node) => node.remove());
}

function nodeToMarkdown(node, context = {}) {
  if (node.nodeType === Node.TEXT_NODE) {
    return normalizeText(node.textContent || "");
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return "";
  }

  const tag = node.tagName.toLowerCase();

  if (tag === "br") return "\n";
  if (tag === "hr") return "\n\n---\n\n";

  if (tag === "pre") {
    const code = node.querySelector("code");
    const language = getCodeLanguage(code || node);
    const text = (code || node).textContent.replace(/\n$/, "");
    return `\n\n\`\`\`${language}\n${text}\n\`\`\`\n\n`;
  }

  if (tag === "code") {
    return `\`${(node.textContent || "").replace(/`/g, "\\`")}\``;
  }

  if (tag === "a") {
    const text = childrenToMarkdown(node, context).trim() || node.href;
    const href = node.href || node.getAttribute("href");
    return href ? `[${text}](${href})` : text;
  }

  if (tag === "strong" || tag === "b") {
    return `**${childrenToMarkdown(node, context).trim()}**`;
  }

  if (tag === "em" || tag === "i") {
    return `_${childrenToMarkdown(node, context).trim()}_`;
  }

  if (/^h[1-6]$/.test(tag)) {
    const level = Number(tag.slice(1));
    return `\n\n${"#".repeat(level)} ${childrenToMarkdown(node, context).trim()}\n\n`;
  }

  if (tag === "blockquote") {
    const text = childrenToMarkdown(node, context).trim();
    return `\n\n${text.split("\n").map((line) => `> ${line}`).join("\n")}\n\n`;
  }

  if (tag === "ul" || tag === "ol") {
    return `\n${Array.from(node.children).map((child, index) => {
      if (child.tagName?.toLowerCase() !== "li") return "";
      const marker = tag === "ol" ? `${index + 1}.` : "-";
      return nodeToMarkdown(child, { ...context, listMarker: marker }).trimEnd();
    }).filter(Boolean).join("\n")}\n`;
  }

  if (tag === "li") {
    const marker = context.listMarker || "-";
    const text = childrenToMarkdown(node, context).trim().replace(/\n/g, "\n  ");
    return `${marker} ${text}`;
  }

  if (tag === "table") {
    return tableToMarkdown(node);
  }

  if (["p", "div", "section", "article", "main"].includes(tag)) {
    const text = childrenToMarkdown(node, context).trim();
    return text ? `\n\n${text}\n\n` : "";
  }

  return childrenToMarkdown(node, context);
}

function childrenToMarkdown(node, context) {
  return Array.from(node.childNodes).map((child) => nodeToMarkdown(child, context)).join("");
}

function tableToMarkdown(table) {
  const rows = Array.from(table.querySelectorAll("tr")).map((row) =>
    Array.from(row.children).map((cell) => childrenToMarkdown(cell, {}).trim().replace(/\|/g, "\\|"))
  ).filter((row) => row.length);

  if (!rows.length) return "";
  const maxCells = Math.max(...rows.map((row) => row.length));
  const normalized = rows.map((row) => [...row, ...Array(maxCells - row.length).fill("")]);
  const [header, ...body] = normalized;
  const separator = Array(maxCells).fill("---");
  return `\n\n| ${header.join(" | ")} |\n| ${separator.join(" | ")} |\n${body.map((row) => `| ${row.join(" | ")} |`).join("\n")}\n\n`;
}

function getCodeLanguage(node) {
  const className = node?.className || "";
  const match = String(className).match(/language-([\w-]+)/);
  return match?.[1] || "";
}

function normalizeText(text) {
  return text.replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ");
}

function normalizeRole(role) {
  const normalized = String(role || "").toLowerCase();
  if (["user", "human"].includes(normalized)) return "user";
  if (["assistant", "model", "bot"].includes(normalized)) return "assistant";
  return normalized || null;
}

function formatRole(role) {
  if (role === "user") return "User";
  if (role === "assistant") return "Assistant";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function getConversationTitle(site) {
  const heading = document.querySelector("h1")?.textContent?.trim();
  const title = heading || document.title.replace(/\s*[|-]\s*(ChatGPT|Claude|Gemini|Grok).*$/i, "").trim();
  return title || `${site} Conversation`;
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "chat-export";
}
})();
