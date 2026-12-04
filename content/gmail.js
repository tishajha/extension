chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PING_FOLLOW_UP_COPILOT") {
    sendResponse({ ok: true, platform: "Gmail" });
  } else if (message?.type === "GET_CONVERSATION") {
    sendResponse(readGmailConversation());
  } else if (message?.type === "INSERT_DRAFT") {
    sendResponse(insertGmailDraft(message.text));
  }
});

function readGmailConversation() {
  const messageBodies = uniqueVisibleElements([
    ...document.querySelectorAll(".adn .a3s"),
    ...document.querySelectorAll('[data-message-id] .a3s'),
    ...document.querySelectorAll(".ii.gt .a3s"),
    ...document.querySelectorAll(".ii.gt")
  ]);

  let messages = messageBodies
    .map((body, index) => {
      const container = body.closest(".adn, [data-message-id], .gs") || body.parentElement;
      const sender = container?.querySelector(".gD")?.getAttribute("email")
        || container?.querySelector(".gD")?.textContent?.trim()
        || container?.querySelector('[email]')?.getAttribute("email")
        || `Message ${index + 1}`;
      const text = cleanText(body.innerText);
      return text ? `${sender}:\n${text}` : "";
    })
    .filter(Boolean);

  let extractionMethod = "message elements";
  if (!messages.length) {
    const thread = findLargestVisible([
      '[role="main"]',
      '.AO .aeF',
      '.nH.if',
      '.nH.aHU'
    ]);
    const fallback = cleanConversationFallback(thread?.innerText);
    if (fallback) {
      messages = [fallback];
      extractionMethod = "visible thread fallback";
    }
  }

  return {
    platform: "Gmail",
    messageCount: messages.length,
    extractionMethod,
    conversation: messages.join("\n\n---\n\n")
  };
}

function insertGmailDraft(text) {
  let editor = findVisible([
    '[role="textbox"][aria-label*="Message Body"]',
    '[role="textbox"][aria-label*="message body" i]',
    'div[contenteditable="true"][role="textbox"]'
  ]);

  if (!editor) {
    const replyButton = findVisible([
      '[role="button"][aria-label^="Reply"]',
      '[role="button"][data-tooltip^="Reply"]'
    ]);
    replyButton?.click();
    editor = findVisible(['div[contenteditable="true"][role="textbox"]']);
  }

  if (!editor) {
    return { ok: false, error: "Open the Gmail reply box and try Insert again." };
  }

  setContentEditableText(editor, text);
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

function setContentEditableText(element, text) {
  element.focus();
  element.replaceChildren();
  text.split("\n").forEach((line, index) => {
    if (index > 0) element.appendChild(document.createElement("br"));
    element.appendChild(document.createTextNode(line));
  });
  element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
}

function cleanText(text) {
  return String(text || "").replace(/\n{3,}/g, "\n\n").trim();
}

function cleanConversationFallback(text) {
  return cleanText(text)
    .split("\n")
    .filter((line) => !/^(Reply|Reply all|Forward|More|Print|In new window)$/i.test(line.trim()))
    .join("\n")
    .slice(0, 18000)
    .trim();
}