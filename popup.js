const elements = {
  pageStatus: document.querySelector("#pageStatus"),
  version: document.querySelector("#version"),
  tone: document.querySelector("#tone"),
  goal: document.querySelector("#goal"),
  notes: document.querySelector("#notes"),
  generate: document.querySelector("#generate"),
  draftSection: document.querySelector("#draftSection"),
  draft: document.querySelector("#draft"),
  insert: document.querySelector("#insert"),
  copy: document.querySelector("#copy"),
  message: document.querySelector("#message"),
  settings: document.querySelector("#settings"),
  apiKey: document.querySelector("#apiKey"),
  model: document.querySelector("#model"),
  saveSettings: document.querySelector("#saveSettings"),
  testConnection: document.querySelector("#testConnection")
};

let activeTabId;
let pageContext;

document.addEventListener("DOMContentLoaded", initialize);
elements.generate.addEventListener("click", generateDraft);
elements.insert.addEventListener("click", insertDraft);
elements.copy.addEventListener("click", copyDraft);
elements.saveSettings.addEventListener("click", saveSettings);
elements.testConnection.addEventListener("click", testConnection);

window.addEventListener("unhandledrejection", (event) => {
  showMessage(event.reason?.message || "An unexpected extension error occurred.", "error");
});

async function initialize() {
  elements.version.textContent = `v${chrome.runtime.getManifest().version}`;
  const settings = await chrome.storage.local.get(["geminiApiKey", "geminiModel"]);
  elements.apiKey.value = settings.geminiApiKey || "";
  elements.model.value = settings.geminiModel || "gemini-3.5-flash-lite";

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTabId = tab?.id;

  try {
    await ensureContentScript(tab);
    pageContext = await sendToActiveTab({ type: "GET_CONVERSATION" });
    if (!pageContext?.conversation) {
      throw new Error("Open a conversation first, then try again.");
    }
    elements.pageStatus.textContent = formatPageStatus(pageContext);
  } catch (error) {
    elements.pageStatus.textContent = "Open a Gmail or LinkedIn conversation";
    showMessage(normalizeTabError(error), "error");
  }

  if (!settings.geminiApiKey) {
    elements.settings.open = true;
    showMessage("Add your API key to generate your first draft.");
  }
}

async function generateDraft() {
  setBusy(elements.generate, true, "Drafting…");
  showMessage("Reading the conversation and drafting a reply…");

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await ensureContentScript(tab);
    pageContext = await sendToActiveTab({ type: "GET_CONVERSATION" });
    if (!pageContext?.conversation) {
      throw new Error("No messages were detected. Open a conversation, reload the Gmail or LinkedIn tab, and try again.");
    }
    const settings = await chrome.storage.local.get(["geminiApiKey", "geminiModel"]);
    const result = await chrome.runtime.sendMessage({
      type: "GENERATE_FOLLOW_UP",
      payload: {
        apiKey: settings.geminiApiKey,
        model: settings.geminiModel || "gemini-3.5-flash-lite",
        conversation: pageContext.conversation,
        platform: pageContext.platform,
        tone: elements.tone.value,
        goal: elements.goal.value,
        notes: elements.notes.value
      }
    });

    if (!result?.ok) {
      throw new Error(result?.error || "Could not generate a draft.");
    }

    elements.draft.value = result.draft;
    elements.draftSection.hidden = false;
    const modelNote = result.model ? ` Generated with ${result.model}.` : "";
    showMessage(`Draft ready.${modelNote} Review it before inserting or sending.`, "success");
  } catch (error) {
    showMessage(normalizeTabError(error), "error");
  } finally {
    setBusy(elements.generate, false, "Generate follow-up");
  }
}

async function insertDraft() {
  const text = elements.draft.value.trim();
  if (!text) return;

  try {
    const result = await sendToActiveTab({ type: "INSERT_DRAFT", text });
    if (!result?.ok) throw new Error(result?.error || "Could not find the reply box.");
    showMessage("Inserted. Review it in the page before sending.", "success");
  } catch (error) {
    showMessage(normalizeTabError(error), "error");
  }
}

async function copyDraft() {
  await navigator.clipboard.writeText(elements.draft.value);
  showMessage("Draft copied.", "success");
}

async function saveSettings() {
  await chrome.storage.local.set({
    geminiApiKey: elements.apiKey.value.trim(),
    geminiModel: elements.model.value.trim() || "gemini-3.5-flash-lite"
  });
  await chrome.storage.local.remove(["openaiApiKey", "openaiModel"]);
  showMessage("Settings saved locally in this Chrome profile.", "success");
}

async function testConnection() {
  const apiKey = elements.apiKey.value.trim();
  const model = elements.model.value.trim() || "gemini-3.5-flash-lite";

  if (!apiKey) {
    showMessage("Paste your Gemini API key before testing.", "error");
    return;
  }

  setBusy(elements.testConnection, true, "Testing…");
  showMessage("Testing the API key and model…");

  try {
    const result = await chrome.runtime.sendMessage({
      type: "TEST_GEMINI_CONNECTION",
      payload: { apiKey, model }
    });
    if (!result?.ok) throw new Error(result?.error || "The API test failed.");

    await chrome.storage.local.set({ geminiApiKey: apiKey, geminiModel: model });
    await chrome.storage.local.remove(["openaiApiKey", "openaiModel"]);
    showMessage("API connection works. Your settings were saved.", "success");
  } catch (error) {
    showMessage(error?.message || "The API connection test failed.", "error");
  } finally {
    setBusy(elements.testConnection, false, "Test API connection");
  }
}

async function sendToActiveTab(message) {
  if (!activeTabId) throw new Error("No active browser tab was found.");
  return chrome.tabs.sendMessage(activeTabId, message);
}

async function ensureContentScript(tab) {
  if (!tab?.id || !tab?.url) throw new Error("No active browser tab was found.");

  let file;
  if (tab.url.startsWith("https://mail.google.com/")) {
    file = "content/gmail.js";
  } else if (tab.url.startsWith("https://www.linkedin.com/")) {
    file = "content/linkedin.js";
  } else {
    throw new Error("Open a Gmail email thread or LinkedIn message conversation first.");
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "PING_FOLLOW_UP_COPILOT" });
    if (response?.ok) return;
  } catch (_error) {
    // The tab was open before installation/update. Inject the current reader now.
  }

  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: [file] });
}

function formatPageStatus(context) {
  const count = context.messageCount || "conversation";
  const method = context.extractionMethod ? ` · ${context.extractionMethod}` : "";
  return `${context.platform} · ${count} messages found${method}`;
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  button.textContent = label;
}

function showMessage(text, type = "") {
  elements.message.textContent = text;
  elements.message.className = type;
}

function normalizeTabError(error) {
  if (/Receiving end does not exist|Could not establish connection/i.test(error?.message || "")) {
    return "This page is not supported. Open Gmail or LinkedIn and reload the page once after installing the extension.";
  }
  return error?.message || "Something went wrong.";
}