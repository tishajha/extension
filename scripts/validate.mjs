import { readFile, access } from "node:fs/promises";
import { constants } from "node:fs";

const requiredFiles = [
  "manifest.json",
  "background.js",
  "popup.html",
  "popup.css",
  "popup.js",
  "content/gmail.js",
  "content/linkedin.js"
];

for (const path of requiredFiles) {
  await access(path, constants.R_OK);
}

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
if (manifest.manifest_version !== 3) throw new Error("Manifest must use version 3.");
if (manifest.version !== "0.5.2") throw new Error("Expected extension version 0.5.2.");
if (!manifest.permissions?.includes("scripting")) throw new Error("Missing scripting permission for on-demand injection.");
if (!manifest.host_permissions?.includes("https://generativelanguage.googleapis.com/*")) throw new Error("Missing Gemini API host permission.");
if (manifest.host_permissions?.some((host) => host.includes("openai.com"))) throw new Error("OpenAI host permission should be removed.");
if (!manifest.background?.service_worker) throw new Error("Missing service worker.");
if (!manifest.action?.default_popup) throw new Error("Missing popup.");
if (manifest.content_scripts?.length !== 2) throw new Error("Expected Gmail and LinkedIn content scripts.");

const popup = await readFile("popup.html", "utf8");
for (const id of ["generate", "draft", "insert", "apiKey", "model", "testConnection"]) {
  if (!popup.includes(`id="${id}"`)) throw new Error(`Popup is missing #${id}.`);
}
if (!popup.includes(">Reschedule an interview</option>")) {
  throw new Error("Popup is missing the interview rescheduling goal.");
}

console.log("✓ Manifest and required extension files are valid.");