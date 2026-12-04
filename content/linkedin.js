chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PING_FOLLOW_UP_COPILOT") {
    sendResponse({ ok: true, platform: "LinkedIn" });
  } else if (message?.type === "GET_CONVERSATION") {
    sendResponse(readLinkedInConversation());
  } else if (message?.type === "INSERT_DRAFT") {
    sendResponse(insertLinkedInDraft(message.text));
  }
});

function readLinkedInConversation() {
  const conversationRoot = findLargestVisible([
    ".msg-s-message-list-content",
    ".msg-s-message-list",
    ".msg-overlay-conversation-bubble--is-active",
    ".msg-convo-wrapper",
    ".msg-thread",
    "main .scaffold-layout__main"
  ]) || document;

  const messageNodes = uniqueVisibleElements([
    ...conversationRoot.querySelectorAll(".msg-s-message-list__event"),
    ...conversationRoot.querySelectorAll(".msg-s-event-listitem"),
    ...conversationRoot.querySelectorAll('[data-event-urn]'),
    ...conversationRoot.querySelectorAll(".msg-s-message-group__message-bubble")
  ]);

  let messages = messageNodes.map((node, index) => {
    const event = node.closest(".msg-s-message-list__event, .msg-s-event-listitem, [data-event-urn]") || node;
    const group = event.closest(".msg-s-message-group, li") || event;
    const sender = group.querySelector(".msg-s-message-group__name")?.textContent?.trim()
      || group.querySelector('[class*="sender"]')?.textContent?.trim()
      || group.querySelector("h3, h4")?.textContent?.trim()
      || `Message ${index + 1}`;
    const body = event.querySelector(".msg-s-event-listitem__body")
      || event.querySelector(".msg-s-message-group__message-bubble")
      || node;
    const text = cleanText(body.innerText);
    return text ? `${sender}:\n${text}` : "";
  }).filter(Boolean);

  messages = [...new Set(messages)];
  let extractionMethod = "message elements";

  if (!messages.length) {
    const fallback = cleanLinkedInFallback(conversationRoot.innerText);
    if (fallback) {
      messages = [fallback];
      extractionMethod = "visible conversation fallback";
    }
  }

  return {
    platform: "LinkedIn",
    messageCount: messages.length,
    extractionMethod,
    conversation: messages.join("\n\n---\n\n")
  };
}

function insertLinkedInDraft(text) {
  const editor = findVisible([
    ".msg-form__contenteditable[contenteditable=" + '"true"' + "]",
    '[contenteditable="true"][role="textbox"]',
    '.msg-form__msg-content-container [contenteditable="true"]'
  ]);

  if (!editor) {
    return { ok: false, error: "Open a LinkedIn message composer and try Insert again." };
  }

  editor.focus();
  editor.replaceChildren();
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  editor.appendChild(paragraph);
  editor.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
  return { ok: true };
}

function uniqueVisibleElements(elements) {
  return [...new Set(elements)].filter((element) => element.offsetParent !== null);
}

function findVisible(selectors) {
  for (const selector of selectors) {
    const element = [...document.querySelectorAll(selector)].find((item) => item.offsetParent !== null);
    if (element) return element;
  }
  return null;
}

function findLargestVisible(selectors) {
  const candidates = selectors.flatMap((selector) => [...document.querySelectorAll(selector)])
    .filter((element) => element.offsetParent !== null && cleanText(element.innerText).length > 40);
  return candidates.sort((a, b) => cleanText(b.innerText).length - cleanText(a.innerText).length)[0] || null;
}

function cleanText(text) {
  return String(text || "").replace(/\n{3,}/g, "\n\n").trim();
}

function cleanLinkedInFallback(text) {
  return cleanText(text)
    .split("\n")
    .filter((line) => !/^(Write a message…?|Send|Messaging|Search messages|Inbox|Jobs|Unread|My Connections|InMail|Starred)$/i.test(line.trim()))
    .join("\n")
    .slice(0, 18000)
    .trim();
}