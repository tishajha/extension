import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
const background = await readFile("background.js", "utf8");
const popup = await readFile("popup.js", "utf8");
const formAssistant = await readFile("content/generic-form.js", "utf8");

assert.equal(manifest.side_panel?.default_path, "popup.html");
assert.ok(manifest.permissions.includes("sidePanel"));
assert.equal(manifest.action?.default_popup, undefined);
assert.match(background, /openPanelOnActionClick:\s*true/);

assert.match(popup, /chrome\.storage\.session\.set/);
assert.match(popup, /chrome\.storage\.session\.get/);
assert.match(popup, /careerRelayPanelState:/);
assert.match(popup, /detectedFormFields/);
assert.match(popup, /selectedFormField/);
assert.match(popup, /draftVisible/);

assert.match(formAssistant, /collectSearchRoots/);
assert.match(formAssistant, /shadowRoot/);
assert.match(formAssistant, /contentDocument/);
assert.match(formAssistant, /MutationObserver/);
assert.match(formAssistant, /FORM_FIELDS_CHANGED/);
assert.match(formAssistant, /beforeinput/);

console.log("✓ Side panel, session state, dynamic form scanning, and controlled-field support tests passed.");