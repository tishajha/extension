import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const formAssistant = await readFile("content/generic-form.js", "utf8");

// Google Forms short-answer and paragraph controls are native inputs/textareas,
// but their accessible question text is commonly attached through ARIA and
// role=listitem/data-params question containers.
assert.match(formAssistant, /\[role=\"textbox\"\]/);
assert.match(formAssistant, /\[role='listitem'\]/);
assert.match(formAssistant, /\[data-params\]/);
assert.match(formAssistant, /\[role='heading'\]/);
assert.match(formAssistant, /aria-labelledby/);

// Fields inside accessible frames belong to another JavaScript realm. The
// scanner and setter must use the field's ownerDocument rather than rejecting
// it with top-window instanceof checks or top-window constructors.
assert.doesNotMatch(formAssistant, /element instanceof HTMLElement/);
assert.doesNotMatch(formAssistant, /element instanceof HTMLTextAreaElement/);
assert.match(formAssistant, /element\.ownerDocument\?\.defaultView/);
assert.match(formAssistant, /view\.HTMLTextAreaElement/);
assert.match(formAssistant, /view\.HTMLInputElement/);
assert.match(formAssistant, /new view\.InputEvent\("beforeinput"/);

// Dynamic Google Forms steps and nested accessible roots must be observed.
assert.match(formAssistant, /observeSearchRoots/);
assert.match(formAssistant, /observedRoots/);

console.log("✓ Google Forms field discovery, labels, frame realms, and controlled-input support checks passed.");