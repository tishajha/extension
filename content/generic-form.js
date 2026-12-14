(() => {
  if (globalThis.__careerRelayFormAssistantLoaded) return;
  globalThis.__careerRelayFormAssistantLoaded = true;

  const FIELD_ATTRIBUTE = "data-career-relay-field-id";
  const UNSAFE_PATTERN = /\b(password|passcode|otp|one[- ]?time|verification code|captcha|security code|cvv|cvc|credit card|debit card|card number|bank account|routing number|upi pin|pin number|social security|ssn|aadhaar|passport number)\b/i;
  let fieldCounter = 0;
  const fieldElements = new Map();
  let mutationTimer;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "PING_FORM_ASSISTANT") {
      sendResponse({ ok: true });
    } else if (message?.type === "GET_FORM_FIELDS") {
      sendResponse({ ok: true, pageTitle: document.title, fields: collectFields() });
    } else if (message?.type === "FILL_FORM_FIELD") {
      sendResponse(fillField(message.fieldId, message.text));
    }
  });

  const observer = new MutationObserver((mutations) => {
    const affectsFields = mutations.some((mutation) => mutation.type === "childList" && mutation.addedNodes.length);
    if (!affectsFields) return;
    clearTimeout(mutationTimer);
    mutationTimer = setTimeout(() => {
      chrome.runtime.sendMessage({ type: "FORM_FIELDS_CHANGED" }).catch(() => {});
    }, 500);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  function collectFields() {
    const selector = [
      "textarea",
      "input:not([type])",
      'input[type="text"]',
      'input[type="email"]',
      'input[type="url"]',
      'input[type="tel"]',
      'input[type="number"]',
      'input[type="search"]',
      '[contenteditable="true"]',
      '[contenteditable="plaintext-only"]'
    ].join(",");
    const candidates = collectSearchRoots(document)
      .flatMap((root) => [...root.querySelectorAll(selector)]);
    fieldElements.clear();

    return [...new Set(candidates)]
      .filter(isSupportedVisibleField)
      .slice(0, 60)
      .map((element, index) => {
        const fieldId = element.getAttribute(FIELD_ATTRIBUTE) || `field-${Date.now()}-${fieldCounter++}`;
        element.setAttribute(FIELD_ATTRIBUTE, fieldId);
        fieldElements.set(fieldId, element);
        return {
          id: fieldId,
          question: (getQuestionText(element) || `Text field ${index + 1}`).slice(0, 600),
          placeholder: String(element.getAttribute("placeholder") || "").slice(0, 300),
          currentValue: readFieldValue(element).slice(0, 1000),
          maxLength: getMaxLength(element),
          multiline: element.tagName === "TEXTAREA" || element.isContentEditable
        };
      });
  }

  function isSupportedVisibleField(element) {
    if (!(element instanceof HTMLElement) || !isElementVisible(element)) return false;
    if (element.matches(":disabled, [readonly], [aria-disabled='true']")) return false;
    const type = String(element.getAttribute("type") || "text").toLowerCase();
    if (["password", "hidden", "file", "checkbox", "radio", "submit", "button"].includes(type)) return false;
    const context = [
      element.getAttribute("name"),
      element.id,
      element.getAttribute("aria-label"),
      element.getAttribute("placeholder"),
      getQuestionText(element)
    ].filter(Boolean).join(" ");
    return !UNSAFE_PATTERN.test(context);
  }

  function getQuestionText(element) {
    const texts = [];
    const root = element.getRootNode();
    if (element.id) {
      const explicitLabel = root.querySelector?.(`label[for="${CSS.escape(element.id)}"]`)
        || document.querySelector(`label[for="${CSS.escape(element.id)}"]`);
      if (explicitLabel) texts.push(explicitLabel.innerText);
    }
    const wrappingLabel = element.closest("label");
    if (wrappingLabel) texts.push(wrappingLabel.innerText);

    const labelledBy = element.getAttribute("aria-labelledby");
    if (labelledBy) {
      for (const id of labelledBy.split(/\s+/)) {
        const label = root.getElementById?.(id) || document.getElementById(id);
        if (label) texts.push(label.innerText || label.textContent);
      }
    }

    const describedBy = element.getAttribute("aria-describedby");
    if (describedBy) {
      for (const id of describedBy.split(/\s+/)) {
        const description = root.getElementById?.(id) || document.getElementById(id);
        if (description) texts.push(description.innerText || description.textContent);
      }
    }

    texts.push(
      element.getAttribute("aria-label"),
      element.getAttribute("placeholder"),
      element.getAttribute("name"),
      element.getAttribute("data-testid")
    );
    const container = element.closest("fieldset, [role='group'], [role='radiogroup'], .form-group, .field, .question, [class*='field'], [class*='question'], li, section, div");
    if (container) {
      const heading = container.querySelector("legend, label, h1, h2, h3, h4, h5, [class*='label'], [class*='question'], [data-testid*='label']");
      if (heading && heading !== element) texts.push(heading.innerText || heading.textContent);
    }

    let previous = element.previousElementSibling;
    for (let count = 0; previous && count < 2; count += 1, previous = previous.previousElementSibling) {
      texts.push(previous.innerText || previous.textContent);
    }
    return cleanText(texts.find((text) => cleanText(text).length > 1) || "");
  }

  function fillField(fieldId, text) {
    const id = String(fieldId || "");
    const element = fieldElements.get(id) || findFieldElement(id);
    if (!element || !isSupportedVisibleField(element)) {
      return { ok: false, error: "The selected field is no longer available. Scan the page again." };
    }

    const value = String(text || "").trim();
    if (!value) return { ok: false, error: "The generated answer is empty." };
    const maxLength = getMaxLength(element);
    const finalValue = maxLength ? value.slice(0, maxLength) : value;

    element.focus();
    element.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, cancelable: true, inputType: "insertText", data: finalValue }));
    if (element.isContentEditable) {
      element.replaceChildren(document.createTextNode(finalValue));
    } else {
      setNativeValue(element, finalValue);
    }
    element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: finalValue }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    element.dispatchEvent(new Event("blur", { bubbles: true }));
    return { ok: true, truncated: finalValue.length < value.length };
  }

  function setNativeValue(element, value) {
    const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const ownSetter = Object.getOwnPropertyDescriptor(element, "value")?.set;
    const prototypeSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    const setter = prototypeSetter && prototypeSetter !== ownSetter ? prototypeSetter : ownSetter;
    if (setter) setter.call(element, value);
    else element.value = value;
  }

  function collectSearchRoots(root) {
    const roots = [root];
    for (const element of root.querySelectorAll?.("*") || []) {
      if (element.shadowRoot) roots.push(...collectSearchRoots(element.shadowRoot));
      if (element.tagName === "IFRAME") {
        try {
          if (element.contentDocument) roots.push(...collectSearchRoots(element.contentDocument));
        } catch (_error) {
          // Cross-origin frames cannot be inspected from the parent page.
        }
      }
    }
    return roots;
  }

  function findFieldElement(fieldId) {
    for (const root of collectSearchRoots(document)) {
      const element = root.querySelector?.(`[${FIELD_ATTRIBUTE}="${CSS.escape(fieldId)}"]`);
      if (element) return element;
    }
    return null;
  }

  function isElementVisible(element) {
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function readFieldValue(element) {
    return element.isContentEditable ? cleanText(element.innerText) : String(element.value || "").trim();
  }

  function getMaxLength(element) {
    const value = Number(element.getAttribute("maxlength"));
    return Number.isInteger(value) && value > 0 ? value : null;
  }

  function cleanText(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }
})();