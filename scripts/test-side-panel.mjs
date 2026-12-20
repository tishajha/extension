import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
const background = await readFile("background.js", "utf8");
const popupHtml = await readFile("popup.html", "utf8");
const popup = await readFile("popup.js", "utf8");
const formAssistant = await readFile("content/generic-form.js", "utf8");

assert.equal(manifest.side_panel?.default_path, "popup.html");
assert.ok(manifest.permissions.includes("sidePanel"));
assert.equal(manifest.action?.default_popup, undefined);
assert.match(background, /openPanelOnActionClick:\s*true/);

assert.doesNotMatch(popup, /chrome\.storage\.session/);
assert.doesNotMatch(popup, /careerRelayPanelState:/);
assert.doesNotMatch(popup, /savePanelState|restorePanelState/);
assert.match(popup, /detectedFormFields/);
assert.match(popup, /GENERIC_EMAIL_GOAL/);
assert.match(popup, /visibilitychange/);
assert.match(popup, /resetTemporaryContext/);
assert.match(popupHtml, /id="refreshWorkflow"/);
assert.match(popup, /refreshWorkflow\.addEventListener\("click", refreshWorkflow\)/);
assert.match(popup, /function refreshWorkflow\(\)\s*{\s*resetTemporaryContext\(\)/);
assert.match(popup, /Saved settings and career profile were kept/);

assert.match(formAssistant, /collectSearchRoots/);
assert.match(formAssistant, /shadowRoot/);
assert.match(formAssistant, /contentDocument/);
assert.match(formAssistant, /MutationObserver/);
assert.match(formAssistant, /FORM_FIELDS_CHANGED/);
assert.match(formAssistant, /beforeinput/);

console.log("✓ Side panel reset behavior, dynamic form scanning, and controlled-field support tests passed.");