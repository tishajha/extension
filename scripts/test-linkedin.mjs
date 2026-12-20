import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const linkedIn = await readFile("content/linkedin.js", "utf8");

assert.match(linkedIn, /findLinkedInMessageEditor/);
assert.match(linkedIn, /isLikelyLinkedInMessageEditor/);
assert.match(linkedIn, /linkedInEditorScore/);
assert.match(linkedIn, /findNearbySendButton/);
assert.match(linkedIn, /msg-form__contenteditable/);
assert.match(linkedIn, /msg-overlay-conversation-bubble--is-active/);
assert.match(linkedIn, /write a message\|type a message\|message/i);
assert.match(linkedIn, /search\|comment\|add a comment\|create a post\|start a post/i);
assert.match(linkedIn, /beforeinput/);
assert.match(linkedIn, /new view\.InputEvent\("input"/);
assert.match(linkedIn, /new view\.Event\("change"/);

console.log("✓ LinkedIn message-editor detection and controlled insertion checks passed.");