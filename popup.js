const PROFILE_STORAGE_KEY = "careerProfile";
const GENERIC_EMAIL_GOAL = "Draft a new standalone email using the user's extra context as the primary instruction.";

const elements = {
  pageStatus: document.querySelector("#pageStatus"),
  version: document.querySelector("#version"),
  refreshWorkflow: document.querySelector("#refreshWorkflow"),
  workflow: document.querySelector("#workflow"),
  tone: document.querySelector("#tone"),
  followUpFields: document.querySelector("#followUpFields"),
  opportunityFields: document.querySelector("#opportunityFields"),
  applicationFields: document.querySelector("#applicationFields"),
  goal: document.querySelector("#goal"),
  notesLabel: document.querySelector("#notesLabel"),
  notesOptional: document.querySelector("#notesOptional"),
  notes: document.querySelector("#notes"),
  readLinkedInPost: document.querySelector("#readLinkedInPost"),
  opportunityPost: document.querySelector("#opportunityPost"),
  outreachFormat: document.querySelector("#outreachFormat"),
  compensationPolicy: document.querySelector("#compensationPolicy"),
  opportunityNotes: document.querySelector("#opportunityNotes"),
  formField: document.querySelector("#formField"),
  scanFields: document.querySelector("#scanFields"),
  answerLength: document.querySelector("#answerLength"),
  answerNotes: document.querySelector("#answerNotes"),
  generate: document.querySelector("#generate"),
  draftSection: document.querySelector("#draftSection"),
  emailComposeFields: document.querySelector("#emailComposeFields"),
  emailRecipient: document.querySelector("#emailRecipient"),
  emailSubject: document.querySelector("#emailSubject"),
  draftLabel: document.querySelector("#draftLabel"),
  draft: document.querySelector("#draft"),
  insert: document.querySelector("#insert"),
  copy: document.querySelector("#copy"),
  message: document.querySelector("#message"),
  careerProfile: document.querySelector("#careerProfile"),
  profileStatus: document.querySelector("#profileStatus"),
  profileName: document.querySelector("#profileName"),
  targetRoles: document.querySelector("#targetRoles"),
  experienceSummary: document.querySelector("#experienceSummary"),
  skills: document.querySelector("#skills"),
  achievements: document.querySelector("#achievements"),
  workPreferences: document.querySelector("#workPreferences"),
  availability: document.querySelector("#availability"),
  compensation: document.querySelector("#compensation"),
  resumeUrl: document.querySelector("#resumeUrl"),
  portfolioUrl: document.querySelector("#portfolioUrl"),
  profileNotes: document.querySelector("#profileNotes"),
  saveProfile: document.querySelector("#saveProfile"),
  settings: document.querySelector("#settings"),
  apiKey: document.querySelector("#apiKey"),
  model: document.querySelector("#model"),
  saveSettings: document.querySelector("#saveSettings"),
  testConnection: document.querySelector("#testConnection")
};

let activeTabId;
let pageContext;
let detectedFormFields = [];

document.addEventListener("DOMContentLoaded", initialize);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") resetTemporaryContext();
});
elements.workflow.addEventListener("change", () => updateWorkflow());
elements.refreshWorkflow.addEventListener("click", refreshWorkflow);
elements.goal.addEventListener("change", updateFollowUpGoal);
elements.outreachFormat.addEventListener("change", () => {
  elements.draftSection.hidden = true;
  updateOpportunityFormat();
  showMessage("Generate a new draft for the selected message format.");
});
elements.readLinkedInPost.addEventListener("click", readCurrentLinkedInPost);
elements.scanFields.addEventListener("click", scanFormFields);
elements.generate.addEventListener("click", generateDraft);
elements.insert.addEventListener("click", insertDraft);
elements.copy.addEventListener("click", copyDraft);
elements.saveProfile.addEventListener("click", saveCareerProfile);
elements.saveSettings.addEventListener("click", saveSettings);
elements.testConnection.addEventListener("click", testConnection);

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "FORM_FIELDS_CHANGED" && elements.workflow.value === "application") {
    if (!sender?.tab?.id || sender.tab.id === activeTabId) scanFormFields({ quiet: true });
  }
});

window.addEventListener("unhandledrejection", (event) => {
  showMessage(event.reason?.message || "An unexpected extension error occurred.", "error");
});

async function initialize() {
  elements.version.textContent = `v${chrome.runtime.getManifest().version}`;
  const settings = await chrome.storage.local.get(["geminiApiKey", "geminiModel", PROFILE_STORAGE_KEY]);
  elements.apiKey.value = settings.geminiApiKey || "";
  elements.model.value = settings.geminiModel || "gemini-3.5-flash-lite";
  populateCareerProfile(settings[PROFILE_STORAGE_KEY] || {});
  updateProfileStatus(settings[PROFILE_STORAGE_KEY]);

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTabId = tab?.id;
  updateWorkflow({ resetDraft: false });

  try {
    await ensureContentScript(tab);
    pageContext = await sendToActiveTab({ type: "GET_CONVERSATION" });
    if (!pageContext?.conversation) throw new Error("Open a conversation first, then try again.");
    elements.pageStatus.textContent = formatPageStatus(pageContext);
  } catch (_error) {
    elements.pageStatus.textContent = "Paste an opportunity, or open Gmail/LinkedIn";
  }

  if (!settings.geminiApiKey) {
    elements.settings.open = true;
    showMessage("Add your API key to generate your first draft.");
  }
}

function updateWorkflow({ resetDraft = true } = {}) {
  const isOpportunity = elements.workflow.value === "opportunity";
  const isApplication = elements.workflow.value === "application";
  elements.followUpFields.hidden = isOpportunity || isApplication;
  elements.opportunityFields.hidden = !isOpportunity;
  elements.applicationFields.hidden = !isApplication;
  elements.generate.textContent = isOpportunity
    ? "Generate outreach message"
    : isApplication
      ? "Generate answer"
      : "Generate follow-up";
  elements.insert.textContent = isOpportunity
    ? "Insert into message"
    : isApplication
      ? "Fill selected field"
      : "Insert into reply";
  elements.pageStatus.textContent = isOpportunity
    ? "Paste a LinkedIn opportunity post below"
    : isApplication
      ? "Scan the current page for answer fields"
      : pageContext?.conversation
        ? formatPageStatus(pageContext)
        : "Open a Gmail or LinkedIn conversation";
  if (resetDraft) elements.draftSection.hidden = true;
  updateOpportunityFormat();
  updateFollowUpGoal();
  if (resetDraft) showMessage("");
  if (isApplication && activeTabId && !detectedFormFields.length) {
    scanFormFields({ quiet: true });
  }
}

function updateFollowUpGoal() {
  if (elements.workflow.value !== "follow-up") return;
  const isGenericEmail = isGenericEmailGoal();
  elements.notesLabel.textContent = isGenericEmail ? "Email instructions" : "Extra context";
  elements.notesOptional.textContent = isGenericEmail ? "(required)" : "(optional)";
  elements.notes.placeholder = isGenericEmail
    ? "Describe the email you want to write, the recipient relationship, purpose, facts to include, and the action you want from them."
    : "Example: Reason, preferred dates, or availability (Tuesday after 2 PM).";
  elements.pageStatus.textContent = isGenericEmail
    ? "Describe the new email in Extra context"
    : pageContext?.conversation
      ? formatPageStatus(pageContext)
      : "Open a Gmail or LinkedIn conversation";
}

function isGenericEmailGoal() {
  return elements.workflow.value === "follow-up" && elements.goal.value === GENERIC_EMAIL_GOAL;
}

function resetTemporaryContext() {
  elements.workflow.value = "follow-up";
  elements.tone.value = "professional and warm";
  elements.goal.selectedIndex = 0;
  elements.notes.value = "";
  elements.opportunityPost.value = "";
  elements.outreachFormat.value = "linkedin-message";
  elements.compensationPolicy.value = "if-requested";
  elements.opportunityNotes.value = "";
  elements.answerLength.value = "medium";
  elements.answerNotes.value = "";
  elements.draft.value = "";
  elements.emailRecipient.value = "";
  elements.emailSubject.value = "";
  elements.draftSection.hidden = true;
  detectedFormFields = [];
  renderFormFields([]);
  updateWorkflow({ resetDraft: false });
  showMessage("");
}

function refreshWorkflow() {
  resetTemporaryContext();
  showMessage("Current workflow cleared. Saved settings and career profile were kept.", "success");
  elements.workflow.focus();
}

function updateOpportunityFormat() {
  const isEmail = isOpportunityEmail();
  const isComment = isOpportunityComment();
  elements.emailComposeFields.hidden = !isEmail;
  elements.draftLabel.textContent = isEmail ? "Email body" : isComment ? "LinkedIn comment" : "Draft";
  if (elements.workflow.value === "opportunity") {
    elements.generate.textContent = isComment ? "Generate comment" : "Generate outreach message";
    elements.insert.textContent = isEmail ? "Open in Gmail" : isComment ? "Copy comment" : "Insert into message";
  }
}

function isOpportunityEmail() {
  return elements.workflow.value === "opportunity" && elements.outreachFormat.value === "email";
}

function isOpportunityComment() {
  return elements.workflow.value === "opportunity" && elements.outreachFormat.value === "linkedin-comment";
}

async function readCurrentLinkedInPost() {
  setBusy(elements.readLinkedInPost, true, "Reading…");
  showMessage("Reading the visible LinkedIn post…");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTabId = tab?.id;
    if (!tab?.url?.startsWith("https://www.linkedin.com/")) {
      throw new Error("Open the LinkedIn post first, then click Read current LinkedIn post.");
    }
    await ensureContentScript(tab);
    const result = await sendToActiveTab({ type: "GET_LINKEDIN_OPPORTUNITY" });
    if (!result?.ok || !result.post) throw new Error(result?.error || "No LinkedIn post was detected.");

    elements.opportunityPost.value = result.post;
    const detectedEmail = result.emails?.[0] || CareerRelayEmailUtils.extractEmailAddresses(result.post)[0];
    if (detectedEmail) elements.emailRecipient.value = detectedEmail;
    showMessage(
      detectedEmail
        ? `Post captured from ${result.source}. Recipient detected: ${detectedEmail}`
        : `Post captured from ${result.source}. No email address was found; enter the recipient manually for email outreach.`,
      detectedEmail ? "success" : ""
    );
  } catch (error) {
    showMessage(normalizeTabError(error), "error");
  } finally {
    setBusy(elements.readLinkedInPost, false, "Read current LinkedIn post");
  }
}

async function generateDraft() {
  if (elements.workflow.value === "opportunity") {
    await generateOpportunityDraft();
    return;
  }
  if (elements.workflow.value === "application") {
    await generateApplicationAnswer();
    return;
  }
  await generateFollowUpDraft();
}

async function scanFormFields({ quiet = false } = {}) {
  setBusy(elements.scanFields, true, "Scanning…");
  if (!quiet) showMessage("Scanning visible answer fields on this page…");
  try {
    const previouslySelectedField = elements.formField.value;
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTabId = tab?.id;
    await ensureGenericFormScript(tab);
    const result = await sendToActiveTab({ type: "GET_FORM_FIELDS" });
    if (!result?.ok) throw new Error(result?.error || "Could not scan this page.");
    detectedFormFields = result.fields || [];
    renderFormFields(detectedFormFields, previouslySelectedField);
    elements.pageStatus.textContent = `${result.pageTitle || "Current page"} · ${detectedFormFields.length} answer fields found`;
    if (!quiet || detectedFormFields.length) {
      showMessage(
        detectedFormFields.length
          ? "Select a question, then generate an answer."
          : "No supported visible text-answer fields were found on this page.",
        detectedFormFields.length ? "success" : "error"
      );
    }
  } catch (error) {
    detectedFormFields = [];
    renderFormFields([]);
    showMessage(normalizeTabError(error), "error");
  } finally {
    setBusy(elements.scanFields, false, "Refresh fields");
  }
}

function renderFormFields(fields, preferredFieldId = "") {
  elements.formField.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = fields.length ? "Select a detected question" : "No questions detected";
  elements.formField.appendChild(placeholder);
  fields.forEach((field, index) => {
    const option = document.createElement("option");
    option.value = field.id;
    option.textContent = `${index + 1}. ${field.question || field.placeholder || "Text field"}`.slice(0, 180);
    elements.formField.appendChild(option);
  });
  if (preferredFieldId && fields.some((field) => field.id === preferredFieldId)) {
    elements.formField.value = preferredFieldId;
  }
}

async function generateApplicationAnswer() {
  const field = detectedFormFields.find((item) => item.id === elements.formField.value);
  if (!field) {
    showMessage("Scan the page and select a question first.", "error");
    return;
  }

  setBusy(elements.generate, true, "Drafting…");
  showMessage("Drafting a truthful answer from your saved career profile…");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTabId = tab?.id;
    const settings = await chrome.storage.local.get(["geminiApiKey", "geminiModel", PROFILE_STORAGE_KEY]);
    const profile = settings[PROFILE_STORAGE_KEY];
    if (!hasRequiredCareerProfile(profile)) {
      elements.careerProfile.open = true;
      throw new Error("Save at least your target roles, experience summary, and skills in Career profile first.");
    }

    const result = await chrome.runtime.sendMessage({
      type: "GENERATE_APPLICATION_ANSWER",
      payload: {
        apiKey: settings.geminiApiKey,
        model: settings.geminiModel || "gemini-3.5-flash-lite",
        question: field.question,
        placeholder: field.placeholder,
        currentValue: field.currentValue,
        maxLength: field.maxLength,
        pageTitle: tab?.title,
        pageUrl: tab?.url,
        tone: elements.tone.value,
        answerLength: elements.answerLength.value,
        notes: elements.answerNotes.value,
        profile
      }
    });
    showGeneratedDraft(result);
  } catch (error) {
    showMessage(error?.message || "Could not generate an answer.", "error");
  } finally {
    setBusy(elements.generate, false, "Generate answer");
  }
}

async function generateFollowUpDraft() {
  const genericEmail = isGenericEmailGoal();
  const notes = elements.notes.value.trim();
  if (genericEmail && !notes) {
    showMessage("Describe the email you want to write in Extra context first.", "error");
    return;
  }
  setBusy(elements.generate, true, "Drafting…");
  showMessage(genericEmail ? "Drafting a new email from your instructions…" : "Reading the conversation and drafting a reply…");

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTabId = tab?.id;
    if (genericEmail) {
      pageContext = null;
      if (tab?.url?.startsWith("https://mail.google.com/") || tab?.url?.startsWith("https://www.linkedin.com/")) {
        try {
          await ensureContentScript(tab);
          pageContext = await sendToActiveTab({ type: "GET_CONVERSATION" });
        } catch (_error) {
          // A custom email can be generated from Extra context without a readable thread.
        }
      }
    } else {
      await ensureContentScript(tab);
      pageContext = await sendToActiveTab({ type: "GET_CONVERSATION" });
    }
    if (!genericEmail && !pageContext?.conversation) {
      throw new Error("No messages were detected. Open a conversation, reload the Gmail or LinkedIn tab, and try again.");
    }
    const settings = await chrome.storage.local.get(["geminiApiKey", "geminiModel"]);
    const result = await chrome.runtime.sendMessage({
      type: "GENERATE_FOLLOW_UP",
      payload: {
        apiKey: settings.geminiApiKey,
        model: settings.geminiModel || "gemini-3.5-flash-lite",
        conversation: pageContext?.conversation || "",
        platform: genericEmail ? "Gmail" : pageContext?.platform,
        tone: elements.tone.value,
        goal: elements.goal.value,
        notes,
        composeMode: genericEmail ? "generic-email" : "reply"
      }
    });
    showGeneratedDraft(result);
  } catch (error) {
    showMessage(normalizeTabError(error), "error");
  } finally {
    setBusy(elements.generate, false, "Generate follow-up");
  }
}

async function generateOpportunityDraft() {
  const post = elements.opportunityPost.value.trim();
  if (!post) {
    showMessage("Paste the LinkedIn opportunity post first.", "error");
    return;
  }

  setBusy(elements.generate, true, "Drafting…");
  showMessage("Matching the opportunity with your saved career profile…");

  try {
    const detectedEmail = CareerRelayEmailUtils.extractEmailAddresses(post)[0];
    if (detectedEmail && !elements.emailRecipient.value.trim()) {
      elements.emailRecipient.value = detectedEmail;
    }
    const settings = await chrome.storage.local.get(["geminiApiKey", "geminiModel", PROFILE_STORAGE_KEY]);
    const profile = settings[PROFILE_STORAGE_KEY];
    if (!hasRequiredCareerProfile(profile)) {
      elements.careerProfile.open = true;
      throw new Error("Save at least your target roles, experience summary, and skills in Career profile first.");
    }

    const result = await chrome.runtime.sendMessage({
      type: "GENERATE_OPPORTUNITY_OUTREACH",
      payload: {
        apiKey: settings.geminiApiKey,
        model: settings.geminiModel || "gemini-3.5-flash-lite",
        post,
        tone: elements.tone.value,
        format: elements.outreachFormat.value,
        compensationPolicy: elements.compensationPolicy.value,
        notes: elements.opportunityNotes.value,
        profile
      }
    });
    showGeneratedDraft(result);
  } catch (error) {
    showMessage(error?.message || "Could not generate the opportunity message.", "error");
  } finally {
    setBusy(elements.generate, false, isOpportunityComment() ? "Generate comment" : "Generate outreach message");
  }
}

function showGeneratedDraft(result) {
  if (!result?.ok) throw new Error(result?.error || "Could not generate a draft.");
  if (isOpportunityEmail()) {
    const parsed = CareerRelayEmailUtils.parseGeneratedEmail(result.draft, buildFallbackEmailSubject());
    elements.emailSubject.value = parsed.subject;
    elements.draft.value = parsed.body;
    const detectedEmail = CareerRelayEmailUtils.extractEmailAddresses(elements.opportunityPost.value)[0];
    if (detectedEmail && !elements.emailRecipient.value.trim()) elements.emailRecipient.value = detectedEmail;
  } else {
    elements.draft.value = result.draft;
  }
  elements.draftSection.hidden = false;
  updateOpportunityFormat();
  const modelNote = result.model ? ` Generated with ${result.model}.` : "";
  const actionNote = isOpportunityEmail()
    ? " Review the recipient, subject, and body, then open it in Gmail."
    : isOpportunityComment()
      ? " Review it, then copy and post it manually on LinkedIn."
      : " Review it before inserting or sending.";
  showMessage(`Draft ready.${modelNote}${actionNote}`, "success");
}

function buildFallbackEmailSubject() {
  const roles = elements.targetRoles.value.trim().split(/[,·|]/)[0]?.trim();
  return roles ? `Interest in ${roles} opportunity` : "Interest in the job opportunity";
}

async function insertDraft() {
  const text = elements.draft.value.trim();
  if (!text) return;

  try {
    if (isOpportunityEmail()) {
      const url = CareerRelayEmailUtils.buildGmailComposeUrl({
        to: elements.emailRecipient.value,
        subject: elements.emailSubject.value,
        body: text
      });
      await chrome.tabs.create({ url });
      showMessage("Gmail compose opened with the recipient, subject, and email body. Review it before sending.", "success");
      return;
    }
    if (isOpportunityComment()) {
      await navigator.clipboard.writeText(text);
      showMessage("Comment copied. Review the LinkedIn post, paste it, and post it manually.", "success");
      return;
    }
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTabId = tab?.id;
    if (isGenericEmailGoal() && !tab?.url?.startsWith("https://mail.google.com/")) {
      throw new Error("Open Gmail to insert this email, or use Copy instead.");
    }
    if (elements.workflow.value === "application") {
      const fieldId = elements.formField.value;
      if (!fieldId) throw new Error("Scan the page and select a question first.");
      await ensureGenericFormScript(tab);
      const result = await sendToActiveTab({ type: "FILL_FORM_FIELD", fieldId, text });
      if (!result?.ok) throw new Error(result?.error || "Could not fill the selected field.");
      showMessage(
        result.truncated
          ? "Filled the field and shortened the answer to its character limit. Review before submitting."
          : "Filled the selected field. Review it before submitting the form.",
        "success"
      );
      return;
    }
    await ensureContentScript(tab);
    const result = await sendToActiveTab({ type: "INSERT_DRAFT", text });
    if (!result?.ok) throw new Error(result?.error || "Could not find the reply box.");
    showMessage("Inserted. Review it on the page before sending.", "success");
  } catch (error) {
    showMessage(normalizeTabError(error), "error");
  }
}

async function copyDraft() {
  const text = elements.draft.value.trim();
  if (!text) return;
  await navigator.clipboard.writeText(text);
  showMessage("Draft copied.", "success");
}

async function saveCareerProfile() {
  const profile = readCareerProfile();
  if (!hasRequiredCareerProfile(profile)) {
    showMessage("Add your target roles, experience summary, and skills before saving.", "error");
    elements.careerProfile.open = true;
    return;
  }
  if (!isOptionalHttpUrl(profile.resumeUrl) || !isOptionalHttpUrl(profile.portfolioUrl)) {
    showMessage("Résumé and portfolio links must start with http:// or https://.", "error");
    return;
  }

  await chrome.storage.local.set({ [PROFILE_STORAGE_KEY]: profile });
  updateProfileStatus(profile);
  showMessage("Career profile saved locally in this Chrome profile.", "success");
}

function readCareerProfile() {
  return {
    name: elements.profileName.value.trim(),
    targetRoles: elements.targetRoles.value.trim(),
    experienceSummary: elements.experienceSummary.value.trim(),
    skills: elements.skills.value.trim(),
    achievements: elements.achievements.value.trim(),
    workPreferences: elements.workPreferences.value.trim(),
    availability: elements.availability.value.trim(),
    compensation: elements.compensation.value.trim(),
    resumeUrl: elements.resumeUrl.value.trim(),
    portfolioUrl: elements.portfolioUrl.value.trim(),
    notes: elements.profileNotes.value.trim()
  };
}

function populateCareerProfile(profile) {
  elements.profileName.value = profile.name || "";
  elements.targetRoles.value = profile.targetRoles || "";
  elements.experienceSummary.value = profile.experienceSummary || "";
  elements.skills.value = profile.skills || "";
  elements.achievements.value = profile.achievements || "";
  elements.workPreferences.value = profile.workPreferences || "";
  elements.availability.value = profile.availability || "";
  elements.compensation.value = profile.compensation || "";
  elements.resumeUrl.value = profile.resumeUrl || "";
  elements.portfolioUrl.value = profile.portfolioUrl || "";
  elements.profileNotes.value = profile.notes || "";
}

function hasRequiredCareerProfile(profile) {
  return Boolean(profile?.targetRoles?.trim() && profile?.experienceSummary?.trim() && profile?.skills?.trim());
}

function updateProfileStatus(profile) {
  elements.profileStatus.textContent = hasRequiredCareerProfile(profile) ? "Saved" : "Not configured";
}

function isOptionalHttpUrl(value) {
  if (!value) return true;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch (_error) {
    return false;
  }
}

async function saveSettings() {
  await chrome.storage.local.set({
    geminiApiKey: elements.apiKey.value.trim(),
    geminiModel: elements.model.value.trim() || "gemini-3.5-flash-lite"
  });
  await chrome.storage.local.remove(["openaiApiKey", "openaiModel"]);
  showMessage("Settings saved locally in this Chrome profile.", "success");
}

async function testConnection() {
  const apiKey = elements.apiKey.value.trim();
  const model = elements.model.value.trim() || "gemini-3.5-flash-lite";
  if (!apiKey) {
    showMessage("Paste your Gemini API key before testing.", "error");
    return;
  }

  setBusy(elements.testConnection, true, "Testing…");
  showMessage("Testing the API key and model…");
  try {
    const result = await chrome.runtime.sendMessage({
      type: "TEST_GEMINI_CONNECTION",
      payload: { apiKey, model }
    });
    if (!result?.ok) throw new Error(result?.error || "The API test failed.");
    await chrome.storage.local.set({ geminiApiKey: apiKey, geminiModel: model });
    await chrome.storage.local.remove(["openaiApiKey", "openaiModel"]);
    showMessage("API connection works. Your settings were saved.", "success");
  } catch (error) {
    showMessage(error?.message || "The API connection test failed.", "error");
  } finally {
    setBusy(elements.testConnection, false, "Test API connection");
  }
}

async function sendToActiveTab(message) {
  if (!activeTabId) throw new Error("No active browser tab was found.");
  return chrome.tabs.sendMessage(activeTabId, message);
}

async function ensureContentScript(tab) {
  if (!tab?.id || !tab?.url) throw new Error("No active browser tab was found.");

  let file;
  if (tab.url.startsWith("https://mail.google.com/")) {
    file = "content/gmail.js";
  } else if (tab.url.startsWith("https://www.linkedin.com/")) {
    file = "content/linkedin.js";
  } else {
    throw new Error("Open Gmail or LinkedIn to insert the draft, or use Copy instead.");
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "PING_CAREER_RELAY" });
    if (response?.ok) return;
  } catch (_error) {
    // The tab was open before installation/update. Inject the current reader now.
  }
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: [file] });
}

async function ensureGenericFormScript(tab) {
  if (!tab?.id || !tab?.url) throw new Error("No active browser tab was found.");
  if (!/^https?:\/\//i.test(tab.url)) {
    throw new Error("This browser page cannot be accessed. Open a normal http or https website.");
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "PING_FORM_ASSISTANT" });
    if (response?.ok) return;
  } catch (_error) {
    // Inject only after the user opens the extension on the active website.
  }
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content/generic-form.js"] });
}

function formatPageStatus(context) {
  const count = context.messageCount || "conversation";
  const method = context.extractionMethod ? ` · ${context.extractionMethod}` : "";
  return `${context.platform} · ${count} messages found${method}`;
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  button.textContent = label;
}

function showMessage(text, type = "") {
  elements.message.textContent = text;
  elements.message.className = type;
}

function normalizeTabError(error) {
  if (/Receiving end does not exist|Could not establish connection/i.test(error?.message || "")) {
    return "Reload the website once after installing or updating the extension, then try again.";
  }
  return error?.message || "Something went wrong.";
}