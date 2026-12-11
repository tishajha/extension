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
  "content/generic-form.js"
];

for (const path of requiredFiles) {
  await access(path, constants.R_OK);
}

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
if (manifest.manifest_version !== 3) throw new Error("Manifest must use version 3.");
if (manifest.name !== "Career Relay") throw new Error("Extension name must be Career Relay.");
if (manifest.action?.default_title !== "Career Relay") throw new Error("Extension action title must be Career Relay.");
if (manifest.version !== "0.8.0") throw new Error("Expected extension version 0.8.0.");
if (!manifest.permissions?.includes("scripting")) throw new Error("Missing scripting permission for on-demand injection.");
if (!manifest.host_permissions?.includes("https://generativelanguage.googleapis.com/*")) throw new Error("Missing Gemini API host permission.");
if (manifest.host_permissions?.some((host) => host.includes("openai.com"))) throw new Error("OpenAI host permission should be removed.");
if (!manifest.background?.service_worker) throw new Error("Missing service worker.");
if (!manifest.action?.default_popup) throw new Error("Missing popup.");
if (manifest.content_scripts?.length !== 2) throw new Error("Expected Gmail and LinkedIn content scripts.");

const popup = await readFile("popup.html", "utf8");
if (!popup.includes("<title>Career Relay</title>") || !popup.includes("<h1>Career Relay")) {
  throw new Error("Popup branding must use Career Relay.");
}
for (const id of [
  "workflow",
  "generate",
  "draft",
  "insert",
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
if (!popup.includes(">Respond to a job opportunity</option>")) {
  throw new Error("Popup is missing the opportunity outreach workflow.");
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

const linkedIn = await readFile("content/linkedin.js", "utf8");
if (!linkedIn.includes("GET_LINKEDIN_OPPORTUNITY")) {
  throw new Error("LinkedIn content script is missing opportunity-post extraction.");
}

const popupScript = await readFile("popup.js", "utf8");
if (!popupScript.includes("buildGmailComposeUrl") || !popupScript.includes("chrome.tabs.create")) {
  throw new Error("Popup is missing the Gmail compose workflow.");
}

const genericForm = await readFile("content/generic-form.js", "utf8");
for (const messageType of ["GET_FORM_FIELDS", "FILL_FORM_FIELD", "PING_FORM_ASSISTANT"]) {
  if (!genericForm.includes(messageType)) throw new Error(`Generic form assistant is missing ${messageType}.`);
}

console.log("✓ Manifest and required extension files are valid.");