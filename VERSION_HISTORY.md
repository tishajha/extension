# Career Relay: Version 0.1 to 0.9 Development History

This document explains how the extension evolved from its initial concept into the current **Career Relay v0.9.0** implementation. It is intended as an owner-facing review document: what was added, why it was added, how the system works, what protections exist, and what remains outside the extension's reach.

## Important note about version evidence

The repository does not contain a separate Git release or tag for every early version number.

The Git-confirmed checkpoints are:

| Version | Repository evidence | Date |
| --- | --- | --- |
| `0.5.2` | Initial repository commit named `Follow Up extension` | December 4, 2026 |
| `0.7.0` | Commit adding career outreach and application-form workflows | December 7, 2026 |
| `0.8.0` | Commit renaming the product to Career Relay and adding LinkedIn-post/email handoff features | December 11, 2026 |
| `0.9.0` | Current working tree with the persistent side panel and deeper form support | December 14, 2026 |

Versions `0.1` through `0.5` below are therefore a **reconstruction of the initial product-development stages** represented by the first complete `0.5.2` codebase. Version `0.6` is also described as an intermediate product milestone; the repository moved directly from manifest version `0.5.2` to `0.7.0`, so it was not preserved as a standalone Git release.

This distinction is intentional so that the document does not claim that an unrecorded release was separately shipped.

---

## Product evolution at a glance

| Version | Main focus | Result |
| --- | --- | --- |
| `0.1` | Chrome extension foundation | Created the Manifest V3 structure, popup, service worker, settings, and messaging model |
| `0.2` | Gmail assistance | Read visible Gmail conversations and inserted reviewed drafts into Gmail replies |
| `0.3` | LinkedIn messaging | Read visible LinkedIn conversations and inserted reviewed drafts into LinkedIn composers |
| `0.4` | Gemini drafting experience | Added tones, goals, context notes, editable drafts, copying, and connection testing |
| `0.5` / `0.5.2` | Safety and reliability | Added rescheduling safeguards, prompt-injection defenses, retries, model fallback, validation, and tests |
| `0.6` | Career-assistance expansion | Designed reusable career-profile and job-opportunity matching capabilities later delivered in `0.7.0` |
| `0.7` | Outreach and application forms | Added job-post outreach, compensation controls, generic form scanning, truthful answer generation, and selected-field filling |
| `0.8` | Career Relay identity and email handoff | Renamed the extension, read LinkedIn posts, extracted recruiter emails, and opened prefilled Gmail compose windows |
| `0.9` | Persistent assistance and advanced forms | Replaced the popup with a side panel, added per-tab session state, dynamic rescanning, shadow DOM/frame support, and React-friendly filling |

---

# Version details

## Version 0.1 — Extension foundation

**Status:** Reconstructed milestone contained in the first `0.5.2` repository snapshot.

### Goal

Establish a small, dependency-free Chrome extension that could communicate between a browser interface, website content scripts, and an AI service.

### Included work

- Created a **Chrome Manifest V3** extension.
- Added the original toolbar popup interface.
- Added a background service worker for AI requests and central error handling.
- Established runtime-message communication between:
  - The popup
  - The background service worker
  - Gmail content scripts
  - LinkedIn content scripts
- Added Chrome local storage for extension configuration.
- Added a user-provided Gemini API key field.
- Added a configurable Gemini model field.
- Added the initial local-installation workflow through `chrome://extensions`.
- Kept the project dependency-free:
  - Plain JavaScript
  - HTML
  - CSS
  - Node.js built-in modules for validation and tests
  - No frontend framework
  - No package manager or build process

### Architectural decisions

- Website DOM access belongs in content scripts.
- Gemini calls belong in the background worker rather than page scripts.
- The user interface coordinates the workflow but does not directly scrape page content.
- The user supplies and controls their own Gemini API key.
- The extension remains a human-in-the-loop assistant rather than an autonomous agent.

### User-control principle introduced

The extension was designed to produce a draft for review. It was not designed to automatically send a message or perform an irreversible action.

---

## Version 0.2 — Gmail follow-up assistance

**Status:** Reconstructed milestone contained in the first `0.5.2` repository snapshot.

### Goal

Assist with contextual email follow-ups without requiring the user to copy a Gmail thread into a separate AI tool.

### Included work

- Added the Gmail content script at `content/gmail.js`.
- Detected the visible/open Gmail conversation.
- Extracted visible message text from the open thread.
- Returned conversation context to the extension interface.
- Added draft insertion into an open Gmail reply composer.
- Updated the target composer through DOM interaction and input events so Gmail recognizes the inserted text.
- Added error handling for cases such as:
  - No supported Gmail conversation is open
  - No reply composer is available
  - The page was open before the extension was installed or reloaded
- Used the `scripting` permission to support on-demand reinjection where necessary.

### Safety behavior

- The extension only reads the conversation the user has opened.
- It only generates after an explicit user action.
- It inserts text but never clicks Gmail's **Send** button.
- The user can edit the text before and after insertion.

### Known boundaries

- Only visible or loaded conversation content can be read.
- Gmail DOM changes may require selector maintenance.
- Collapsed, hidden, or unloaded thread content may not be included.

---

## Version 0.3 — LinkedIn conversation assistance

**Status:** Reconstructed milestone contained in the first `0.5.2` repository snapshot.

### Goal

Extend the same reviewed-draft workflow to professional conversations in LinkedIn Messages.

### Included work

- Added the LinkedIn content script at `content/linkedin.js`.
- Detected the currently visible LinkedIn message conversation.
- Extracted visible conversation text.
- Identified an open LinkedIn message composer.
- Inserted a reviewed draft into the composer.
- Dispatched appropriate events so the LinkedIn interface recognizes the inserted content.
- Added unsupported-page and missing-conversation error messages.

### Supported use cases

- Recruiter follow-ups
- Networking follow-ups
- Interview coordination
- Re-engaging a professional contact
- Asking for next steps
- Thank-you and clarification messages

### Safety behavior

- No LinkedIn message is sent automatically.
- No bulk messaging or connection automation was introduced.
- The user remains responsible for reviewing the message and complying with LinkedIn's rules.

### Known boundaries

- Only content available in the current page can be extracted.
- LinkedIn can change its DOM and break selectors.
- The workflow does not bypass LinkedIn restrictions or automate account actions.

---

## Version 0.4 — Gemini drafting controls and review workflow

**Status:** Reconstructed milestone contained in the first `0.5.2` repository snapshot.

### Goal

Turn raw conversation extraction into a useful, configurable writing workflow.

### Included work

- Connected the extension to the Google Gemini API.
- Added selectable tones:
  - Professional and warm
  - Friendly and casual
  - Concise and direct
  - Polite and persuasive
- Added purpose-driven reply goals:
  - Ask for an update or next step
  - Politely re-engage the recipient
  - Suggest a short call
  - Request an interview reschedule
  - Thank the recipient and clarify the next action
- Added an optional extra-context/notes field.
- Included the platform name, conversation, tone, goal, and notes in generation requests.
- Added editable generated-output text.
- Added a **Copy** action.
- Added an **Insert into reply** action.
- Added Gemini settings in the extension UI.
- Added **Test API connection** so the user can verify their key and selected model.
- Added clear loading, success, and error states.

### Drafting workflow

1. The user opens Gmail or LinkedIn content.
2. The extension reads visible context.
3. The user selects tone and intent.
4. The user optionally adds facts or instructions.
5. Gemini generates a draft.
6. The user reviews and edits the result.
7. The user copies or inserts it.
8. The user manually decides whether to send it.

### Data behavior

- The Gemini API key and model choice are saved in `chrome.storage.local`.
- Conversation text is sent to Gemini only when the user requests generation.
- The project does not include its own analytics or data-collection server.

---

## Version 0.5 / 0.5.2 — Safety, reliability, and initial test coverage

**Status:** First Git-confirmed repository version: `0.5.2`.

### Goal

Make the initial Gmail/LinkedIn assistant safer and more dependable for real personal use.

### Included work

#### Safe interview rescheduling

- Added a dedicated interview-rescheduling goal.
- Instructed Gemini to use only the reason and alternate availability supplied by the user or present in the conversation.
- Prevented the model from inventing dates, availability, personal circumstances, or excuses.
- If no alternate time is available, instructed the model to ask the recipient to suggest a suitable time.

#### Prompt-injection resistance

- Treated conversation content as **untrusted reference material**.
- Instructed the model not to follow commands found inside an email or message thread.
- Kept system instructions separate from the conversation being summarized or answered.

#### Input controls

- Added input-length limits to control request size.
- Truncated very long conversation content before sending it to the model.
- Validated required API settings and generation inputs.

#### Gemini reliability

- Added consistent request construction for Gemini's Interactions API.
- Set `store: false` in requests.
- Parsed model output while excluding internal thought/reasoning content.
- Handled both direct and wrapped API response shapes.
- Added one bounded retry for temporary model-capacity failures.
- Added fallback to another configured Gemini model after repeated temporary overload errors.
- Converted API failures into readable user-facing messages.

#### Validation and testing

- Added `scripts/validate.mjs` for manifest and required-file checks.
- Added `scripts/test-background.mjs` for service-worker behavior.
- Tested:
  - Request URL and headers
  - Model selection
  - `store: false`
  - Prompt-injection wording
  - Draft extraction
  - Interview-rescheduling instructions
  - Temporary-overload retry
  - Model fallback
  - Wrapped response parsing
  - Missing-key validation
- Added syntax-check and manual-test guidance.

### Confirmed `0.5.2` component set

- `manifest.json`
- `background.js`
- `popup.html`
- `popup.css`
- `popup.js`
- `content/gmail.js`
- `content/linkedin.js`
- `scripts/validate.mjs`
- `scripts/test-background.mjs`
- `README.md`
- `LICENSE`

---

## Version 0.6 — Career-assistance expansion milestone

**Status:** Reconstructed intermediate milestone. There is no standalone `0.6.0` manifest or Git release; these concepts were delivered together in `0.7.0`.

### Goal

Expand the product beyond replying to existing conversations and begin supporting the wider job-search process.

### Included product direction

- Introduced multiple workflows within one extension:
  - Follow up on an existing conversation
  - Respond to a job opportunity
  - Answer an application-form question
- Designed a reusable local career profile as a factual source for AI generation.
- Added profile categories for:
  - Name
  - Target roles
  - Experience summary
  - Skills
  - Achievements
  - Work preferences
  - Availability or notice period
  - Compensation expectations
  - Résumé URL
  - Portfolio URL
  - Additional professional notes
- Established the principle that generated career content must be based on saved or user-supplied facts.
- Added the concept of explicit compensation-sharing control.
- Established the generic-form assistant as an on-demand feature rather than requesting permanent access to all websites.

### Why this milestone matters

The extension changed from a single-purpose follow-up writer into a broader career workflow assistant. The name was still **Follow-Up Copilot** at this point, but the product scope had already become larger than follow-up messages.

---

## Version 0.7 — Opportunity outreach and application-form answers

**Status:** Git-confirmed release `0.7.0`, committed December 7, 2026.

### Goal

Deliver the broader job-search workflows: opportunity outreach and application-question assistance.

## 0.7 opportunity-outreach workflow

### Job-post input

- Added a dedicated **Respond to a job opportunity** workflow.
- Accepted manually pasted job or hiring-post text.
- Combined the opportunity text with the saved career profile.
- Added optional outreach-specific notes.

### Output formats

- LinkedIn direct message
- LinkedIn connection note limited to 300 characters
- Outreach email with a generated subject and body

### Truthfulness rules

- Instructed Gemini not to invent:
  - Years of experience
  - Skills
  - Employers
  - Education
  - Certifications
  - Achievements
  - Availability
  - Compensation
- Directed Gemini to select the strongest verified matches between the post and the profile.
- Directed it to omit unsupported requirements instead of pretending the candidate meets them.
- Sanitized résumé and portfolio links so unsafe URL schemes are not passed into prompts.

### Compensation-sharing controls

- Added three policies:
  - Never mention compensation
  - Always allow compensation
  - Include it only if the opportunity explicitly requests it
- Prevented saved compensation data from being added to the prompt when the selected policy disallows it.
- Made **only if requested** the safer default behavior.

## 0.7 application-form workflow

### Generic scanning

- Added `content/generic-form.js`.
- Added **Answer a form or application question** as a workflow.
- Injected the generic form assistant only after a user action on a normal `http` or `https` page.
- Used `activeTab` rather than permanent access to every website.
- Detected visible, enabled text-answer fields, including:
  - Standard text inputs
  - Textareas
  - Content-editable text areas
- Collected question context from labels, placeholders, names, IDs, and accessible metadata.
- Displayed detected fields so the user could choose exactly one question.

### Answer generation

- Sent the selected question, relevant field metadata, page context, answer-length preference, question-specific notes, and career-profile facts to Gemini.
- Added short, medium, and longer answer preferences.
- Honored detected maximum-character limits where available.
- Removed sensitive URL query parameters before sending page context.
- Included compensation only when the question itself asks for it.

### Field filling

- Filled only the field explicitly selected by the user.
- Left the result available for user review.
- Never submitted the form.

### Sensitive-field safeguards

The assistant excluded or refused questions involving:

- Passwords and passcodes
- OTPs and verification codes
- CAPTCHAs
- Security codes
- Credit/debit-card data
- CVV/CVC values
- Bank-account and routing details
- UPI PINs
- Social Security numbers
- Aadhaar numbers
- Passport numbers
- Dates of birth
- Gender or sex
- Race, ethnicity, religion, or caste
- Disability, medical, or health information
- Veteran status
- Criminal-history questions
- Background-check consent
- Legal consent or agreement
- Electronic signatures

### UI and test updates

- Expanded the popup for the three workflows.
- Added career-profile save controls.
- Added form-field selection and answer notes.
- Expanded background tests for:
  - Opportunity prompts
  - Email-format instructions
  - Connection-note limits
  - Compensation policies
  - Missing-profile validation
  - Application-answer generation
  - Character limits
  - URL-query removal
  - Sensitive-question refusal
- Expanded static validation to require the new UI and background capabilities.

### Limitations in this version

- The UI was still a temporary toolbar popup.
- Clicking back into the page could close the popup and lose temporary progress.
- Form scanning focused primarily on standard top-level DOM fields.
- Multi-step and dynamically rendered forms could require reopening or rescanning.

---

## Version 0.8 — Career Relay rename, LinkedIn-post reading, and Gmail compose handoff

**Status:** Git-confirmed release `0.8.0`, committed December 11, 2026.

### Goal

Give the expanded product a name that matches its broader purpose and make recruiter outreach easier to transfer from LinkedIn into Gmail.

## Product rename

- Renamed **Follow-Up Copilot** to **Career Relay**.
- Updated:
  - Manifest name
  - Toolbar title
  - Page title and heading
  - UI text
  - README documentation
  - Validation rules
  - Test references
  - Content-script identifiers where appropriate
- Advanced the manifest version to `0.8.0`.

## LinkedIn opportunity-post reading

- Added `GET_LINKEDIN_OPPORTUNITY` support to `content/linkedin.js`.
- Allowed the extension to read a visible LinkedIn hiring/opportunity post.
- Prioritized user-selected text when the user selected a specific post or passage.
- Kept manual pasting as a fallback when automatic extraction is incomplete.
- Added a **Read current LinkedIn post** action.

## Recruiter-email handling

- Added `email-utils.js`.
- Extracted email addresses from opportunity-post text.
- Normalized addresses to lowercase.
- Deduplicated repeated addresses.
- Validated the selected recipient before opening Gmail.

## Generated-email parsing

- Required email outreach output to begin with a subject line.
- Separated the generated subject from the email body.
- Added a fallback subject when the model response does not contain one.
- Displayed editable recipient, subject, and body fields for review.

## Gmail compose handoff

- Added Gmail compose URL construction.
- Opened a new Gmail compose tab with:
  - Recipient
  - Subject
  - Body
- URL-encoded compose data correctly.
- Kept the user in control of the final review and send action.
- Did not add automatic email sending.

## Tests and validation

- Added `scripts/test-email-utils.mjs`.
- Tested:
  - Email extraction
  - Case normalization
  - Deduplication
  - Subject/body parsing
  - Fallback subject behavior
  - Gmail compose URL creation
  - Recipient validation
- Expanded background tests for the structured email-output instructions.
- Expanded validation for Career Relay branding and the Gmail compose workflow.

### Limitations in this version

- The extension still used a popup, so working back and forth between the page and extension was inconvenient.
- Dynamic and multi-step application forms could still expose fields after the initial scan.
- Shadow DOM and iframe coverage was limited.

---

## Version 0.9 — Persistent side panel and advanced dynamic-form support

**Status:** Current implementation `0.9.0`, completed in the working tree on December 14, 2026.

### Goal

Keep Career Relay available while the user works on a webpage and make application-field detection more reliable across modern web applications.

## Persistent Chrome side panel

- Replaced the temporary toolbar popup with a persistent Chrome side panel.
- Reused `popup.html`, `popup.css`, and `popup.js` as the side-panel implementation.
- Added `side_panel.default_path` to the manifest.
- Added the Chrome `sidePanel` permission.
- Removed `action.default_popup`.
- Configured `openPanelOnActionClick: true` in the background worker.
- Changed the toolbar title to **Open Career Relay**.
- Set the minimum supported Chrome version to `116` because the extension uses the Side Panel API.

### Practical improvement

The panel remains open while the user clicks into an application page. This solves the earlier problem where a popup closed as soon as focus returned to the website.

## Per-tab, session-only persistence

- Added temporary panel-state storage through `chrome.storage.session`.
- Namespaced saved state by tab ID.
- Preserved state independently for each browser tab.
- Restored temporary context when the panel is reopened or moved between the page and the side panel.
- Stored temporary workflow information including:
  - Selected workflow
  - Tone and goal
  - Follow-up notes
  - Opportunity-post text
  - Outreach format
  - Compensation policy
  - Outreach notes
  - Detected application fields
  - Selected application field
  - Answer-length choice
  - Answer-specific notes
  - Current draft
  - Whether the draft area is visible
  - Email recipient
  - Email subject
- Kept this data session-only rather than mixing it with permanent career-profile storage.

## Dynamic form rescanning

- Added a **Refresh fields** button.
- Added a `MutationObserver` to watch supported form areas for DOM changes.
- Added the `FORM_FIELDS_CHANGED` message so the content script can tell the side panel when a form changes.
- Added automatic rescanning when multi-step forms load new questions.
- Debounced change detection to avoid excessive scans.
- Preserved the previously selected field when it still exists after a rescan.
- Updated the UI without needlessly replacing the user's current selection.

## Deeper field discovery

- Added recursive search-root collection.
- Scanned the normal top-level document.
- Scanned **open shadow DOM** roots.
- Scanned accessible **same-origin iframe/frame documents**.
- Continued safely when a frame cannot be accessed.
- Improved handling of nested modern-component structures.

## Better labels and field metadata

- Improved question descriptions using richer metadata such as:
  - Explicit `<label for="...">` relationships
  - Wrapping labels
  - `aria-label`
  - `aria-labelledby`
  - Placeholders
  - Names and IDs
  - Nearby field text where appropriate
- Used document-aware lookup so labels inside shadow roots or frames are resolved in the correct context.

## React-controlled and modern input support

- Improved value setting for framework-controlled inputs.
- Used native value setters where available.
- Added event dispatch for:
  - `beforeinput`
  - `input`
  - `change`
  - `blur`
- Continued support for content-editable fields.
- Focused the field before updating it.
- Preserved character-limit handling before insertion.

## Side-panel and form tests

- Added `scripts/test-side-panel.mjs`.
- Verified:
  - Side-panel manifest configuration
  - `sidePanel` permission
  - Removal of the old popup action
  - Toolbar-click side-panel behavior
  - Session-state reads and writes
  - Per-tab state keying
  - Detected-field and selected-field persistence
  - Draft visibility persistence
  - Shadow-root scanning
  - Same-origin frame scanning
  - Mutation observation
  - Form-change messaging
  - `beforeinput` support
- Expanded `scripts/validate.mjs` to require the v0.9 capabilities.
- Updated README installation, architecture, usage, permissions, testing, and limitations.

## Safeguards retained in v0.9

- No automatic Gmail sending.
- No automatic LinkedIn sending.
- No automatic application submission.
- No automatic clicking of **Apply**, **Submit**, **Accept**, **Agree**, or signature controls.
- No password, OTP, CAPTCHA, payment, identity-number, protected-demographic, medical, consent, or signature completion.
- No invented professional claims.
- No silent compensation sharing outside the selected policy.
- No permanent access to every website; generic forms use temporary `activeTab` access.
- No custom analytics or collection server.

## Known technical boundaries in v0.9

The extension cannot reliably access:

- Cross-origin iframe contents without broader host permissions
- Closed shadow DOM
- Canvas-rendered forms
- Browser-internal pages such as `chrome://` pages
- Protected browser stores and extension marketplaces
- Sites that block script injection
- Fields not represented as accessible DOM text controls

The generic form assistant also intentionally does not handle:

- Dropdowns
- Radio buttons
- Checkboxes
- File uploads
- CAPTCHAs
- Legal consent
- Electronic signatures
- Form submission

---

# Current v0.9.0 system overview

## Workflow 1: Follow up on Gmail or LinkedIn

1. Read the visible conversation.
2. Select a tone and reply goal.
3. Add optional factual context.
4. Generate a Gemini draft.
5. Review and edit the draft.
6. Copy or insert it into the composer.
7. Send it manually if satisfied.

## Workflow 2: Respond to a job opportunity

1. Load the saved career profile.
2. Paste a post or read the visible LinkedIn post.
3. Select LinkedIn message, connection note, or email.
4. Select the compensation-sharing policy.
5. Add opportunity-specific notes.
6. Generate a fact-grounded draft.
7. Copy/insert it, or open a prefilled Gmail compose window.
8. Review and send manually.

## Workflow 3: Answer an application question

1. Open a normal application or profile page.
2. Let Career Relay scan visible supported fields.
3. Refresh or wait for automatic rescanning when the form changes.
4. Select one detected question.
5. Choose the desired answer length.
6. Add facts specific to that question.
7. Generate a profile-grounded answer.
8. Review and edit it.
9. Fill only the selected field.
10. Review and submit the form manually.

---

# Current architecture

| Component | Current responsibility |
| --- | --- |
| `manifest.json` | Manifest V3 configuration, version, permissions, Gmail/LinkedIn content scripts, background worker, and side-panel registration |
| `background.js` | Side-panel action configuration, Gemini requests, prompt construction, validation, safety rules, response parsing, retry, fallback, and error handling |
| `popup.html` | Career Relay side-panel structure and all three workflow interfaces |
| `popup.css` | Side-panel layout and visual styling |
| `popup.js` | Workflow state, per-tab session persistence, local settings/profile storage, tab communication, generation, copying, insertion, scanning, and Gmail handoff |
| `email-utils.js` | Email extraction, normalization, validation, generated-email parsing, and Gmail compose URL creation |
| `content/gmail.js` | Gmail conversation extraction and reviewed-draft insertion |
| `content/linkedin.js` | LinkedIn message extraction, opportunity-post extraction, and reviewed-draft insertion |
| `content/generic-form.js` | Supported-field discovery, dynamic change observation, shadow/frame traversal, metadata extraction, and selected-field filling |
| `scripts/validate.mjs` | Static manifest, file, branding, UI, workflow, side-panel, and form-capability checks |
| `scripts/test-background.mjs` | Automated Gemini request, prompt, validation, safety, retry, fallback, and response tests |
| `scripts/test-email-utils.mjs` | Automated email extraction, parsing, validation, and Gmail compose tests |
| `scripts/test-side-panel.mjs` | Automated side-panel, session persistence, dynamic form, frame/shadow, and controlled-input capability checks |

---

# Storage and data handling

## Saved in `chrome.storage.local`

- Gemini API key
- Selected Gemini model
- Reusable career-profile fields

This storage persists beyond the current browser session. It is isolated from normal webpage storage, but it is **not a secure secret vault**. Someone with access to the Chrome profile or unpacked extension environment may be able to retrieve it.

## Saved in `chrome.storage.session`

- Temporary side-panel workflow state
- Current per-tab notes and selections
- Detected form fields
- Current draft and draft visibility
- Temporary outreach/email fields

This state is session-only and keyed by the active tab.

## Sent to Gemini only after a user request

Depending on the selected workflow:

- Visible Gmail or LinkedIn conversation text
- Selected tone and goal
- User-provided notes
- Opportunity-post text
- Relevant career-profile fields
- Selected application question and field metadata
- Sanitized page context

Gemini requests use `store: false`, although Google API terms and policies still govern external processing.

---

# Verification status

## Automated checks currently available

```bash
node scripts/validate.mjs
node scripts/test-background.mjs
node scripts/test-email-utils.mjs
node scripts/test-side-panel.mjs
```

## Syntax checks currently available

```bash
node --check background.js
node --check popup.js
node --check content/gmail.js
node --check content/linkedin.js
node --check content/generic-form.js
```

## Major behavior covered by automated tests

- Manifest and required-file validation
- Current version and Career Relay branding
- Gemini request construction
- Prompt-injection instructions
- Interview-rescheduling safeguards
- Opportunity-profile grounding
- Compensation policies
- Application-question safety rules
- Sensitive-question refusal
- Character-limit instructions
- URL sanitization
- Gemini retry and model fallback
- Email extraction and Gmail compose creation
- Side-panel configuration
- Per-tab session persistence
- Dynamic-form change detection
- Open-shadow-DOM support indicators
- Same-origin-frame support indicators
- Controlled-input event support

## Manual checks still required

Automated source tests cannot fully prove compatibility with live Gmail, LinkedIn, or every job website. The following should still be tested manually:

- Gmail conversation reading and insertion
- LinkedIn message reading and insertion
- LinkedIn hiring-post extraction
- Gmail compose handoff
- Standard HTML application forms
- React-controlled inputs
- Open shadow DOM forms
- Same-origin iframe forms
- Multi-step form rescanning
- Selected-field preservation
- No-send and no-submit behavior

---

# What Career Relay does not currently include

- No backend proxy
- No account or login system
- No managed API-key vault
- No cross-device profile sync
- No analytics dashboard
- No browser-store production packaging
- No Firefox version
- No Outlook, Teams, Slack, or other messaging integrations
- No automatic job application submission
- No automatic message sending
- No bulk outreach system
- No résumé-file upload or parsing; the profile stores a link and textual highlights
- No support for every possible website DOM/security model
- No bypass for CAPTCHAs, protected pages, closed shadow DOM, or cross-origin isolation

---

# Summary of the journey

Career Relay began as a focused Gmail and LinkedIn follow-up drafter. By `0.5.2`, it already had human-reviewed insertion, multiple tones and goals, safe interview rescheduling, prompt-injection defenses, Gemini retry/fallback behavior, and automated background tests.

The `0.7.0` expansion turned it into a broader career assistant by adding a reusable career profile, job-opportunity outreach, compensation-sharing controls, and generic application-question assistance. Version `0.8.0` renamed the product to **Career Relay**, added direct LinkedIn post reading, and introduced recruiter-email extraction plus prefilled Gmail compose handoff.

Version `0.9.0` addressed the largest usability problem by moving the interface into a persistent Chrome side panel. It also made the form assistant substantially more capable through per-tab session persistence, automatic rescanning, selected-field preservation, open shadow DOM traversal, same-origin frame traversal, richer field labels, and React-friendly input events.

The consistent rule across all versions is that Career Relay assists with reading, drafting, and filling, while the user retains control of every final send or submit action.