import { readFile, access } from "node:fs/promises";
import { constants } from "node:fs";

const requiredFiles = [
  "manifest.json",
  "background.js",
  "popup.html",
  "popup.css",
  "popup.js",
  "email-utils.js",
  "content/gmail.js",
  "content/linkedin.js",
  "content/generic-form.js",
  "scripts/test-google-forms.mjs",
  "scripts/test-linkedin.mjs"
];

for (const path of requiredFiles) {
  await access(path, constants.R_OK);
}

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
if (manifest.manifest_version !== 3) throw new Error("Manifest must use version 3.");
if (manifest.name !== "Career Relay") throw new Error("Extension name must be Career Relay.");
if (manifest.action?.default_title !== "Open Career Relay") throw new Error("Extension action title must be Open Career Relay.");
if (manifest.version !== "0.9.0") throw new Error("Expected extension version 0.9.0.");
if (!manifest.permissions?.includes("scripting")) throw new Error("Missing scripting permission for on-demand injection.");
if (!manifest.permissions?.includes("sidePanel")) throw new Error("Missing sidePanel permission.");
if (!manifest.host_permissions?.includes("https://generativelanguage.googleapis.com/*")) throw new Error("Missing Gemini API host permission.");
if (manifest.host_permissions?.some((host) => host.includes("openai.com"))) throw new Error("OpenAI host permission should be removed.");
if (!manifest.background?.service_worker) throw new Error("Missing service worker.");
if (manifest.action?.default_popup) throw new Error("The action must open the side panel, not a transient popup.");
if (manifest.side_panel?.default_path !== "popup.html") throw new Error("Missing Career Relay side panel page.");
if (manifest.content_scripts?.length !== 2) throw new Error("Expected Gmail and LinkedIn content scripts.");

const popup = await readFile("popup.html", "utf8");
if (!popup.includes("<title>Career Relay</title>") || !popup.includes("<h1>Career Relay")) {
  throw new Error("Popup branding must use Career Relay.");
}
for (const id of [
  "workflow",
  "refreshWorkflow",
  "generate",
  "draft",
  "insert",
  "notesLabel",
  "notesOptional",
  "opportunityPost",
  "readLinkedInPost",
  "applicationFields",
  "formField",
  "scanFields",
  "answerLength",
  "answerNotes",
  "outreachFormat",
  "emailComposeFields",
  "emailRecipient",
  "emailSubject",
  "compensationPolicy",
  "careerProfile",
  "targetRoles",
  "experienceSummary",
  "skills",
  "saveProfile",
  "apiKey",
  "model",
  "testConnection"
]) {
  if (!popup.includes(`id="${id}"`)) throw new Error(`Popup is missing #${id}.`);
}
if (!popup.includes(">Reschedule an interview</option>")) {
  throw new Error("Popup is missing the interview rescheduling goal.");
}
if (!popup.includes(">Write a custom email from extra context</option>")) {
  throw new Error("Popup is missing the custom email goal.");
}
if (!popup.includes(">Respond to a job opportunity</option>")) {
  throw new Error("Popup is missing the opportunity outreach workflow.");
}
if (!popup.includes('<option value="linkedin-comment">LinkedIn post comment</option>')) {
  throw new Error("Popup is missing the LinkedIn post comment format.");
}
if (!popup.includes(">Answer a form or application question</option>")) {
  throw new Error("Popup is missing the generic application-answer workflow.");
}

const background = await readFile("background.js", "utf8");
if (!background.includes("GENERATE_OPPORTUNITY_OUTREACH")) {
  throw new Error("Background worker is missing opportunity outreach generation.");
}
if (!background.includes("GENERATE_APPLICATION_ANSWER")) {
  throw new Error("Background worker is missing application answer generation.");
}
if (!background.includes('"linkedin-comment"') || !background.includes("public LinkedIn post comment")) {
  throw new Error("Background worker is missing public LinkedIn comment generation.");
}
if (!background.includes("openPanelOnActionClick")) {
  throw new Error("Background worker is missing side-panel action behavior.");
}

const linkedIn = await readFile("content/linkedin.js", "utf8");
if (!linkedIn.includes("GET_LINKEDIN_OPPORTUNITY")) {
  throw new Error("LinkedIn content script is missing opportunity-post extraction.");
}
for (const capability of ["findLinkedInMessageEditor", "linkedInEditorScore", "findNearbySendButton", "beforeinput"]) {
  if (!linkedIn.includes(capability)) throw new Error(`LinkedIn content script is missing ${capability}.`);
}

const popupScript = await readFile("popup.js", "utf8");
if (!popupScript.includes("buildGmailComposeUrl") || !popupScript.includes("chrome.tabs.create")) {
  throw new Error("Popup is missing the Gmail compose workflow.");
}
if (!popupScript.includes("isOpportunityComment") || !popupScript.includes("Copy comment")) {
  throw new Error("Popup is missing the reviewed LinkedIn comment copy workflow.");
}

const genericForm = await readFile("content/generic-form.js", "utf8");
for (const messageType of ["GET_FORM_FIELDS", "FILL_FORM_FIELD", "PING_FORM_ASSISTANT"]) {
  if (!genericForm.includes(messageType)) throw new Error(`Generic form assistant is missing ${messageType}.`);
}
for (const capability of ["shadowRoot", "MutationObserver", "FORM_FIELDS_CHANGED", "contentDocument", "[role=\"textbox\"]", "[role='listitem']", "ownerDocument?.defaultView"]) {
  if (!genericForm.includes(capability)) throw new Error(`Generic form assistant is missing ${capability} support.`);
}

if (popupScript.includes("chrome.storage.session") || popupScript.includes("PANEL_STATE_PREFIX")) {
  throw new Error("Temporary workflow context must reset when the side panel closes.");
}
if (!popupScript.includes("visibilitychange") || !popupScript.includes("resetTemporaryContext")) {
  throw new Error("Side panel is missing its close/hide reset behavior.");
}
if (!popupScript.includes('refreshWorkflow.addEventListener("click", refreshWorkflow)') || !popupScript.includes("function refreshWorkflow()")) {
  throw new Error("Side panel is missing its manual workflow refresh behavior.");
}
if (!popupScript.includes("GENERIC_EMAIL_GOAL") || !popupScript.includes('composeMode: genericEmail ? "generic-email" : "reply"')) {
  throw new Error("Popup is missing the custom standalone email workflow.");
}

console.log("✓ Manifest and required extension files are valid.");