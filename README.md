# Career Relay

AI-assisted follow-up drafting for Gmail and LinkedIn, directly inside Chrome.

Career Relay reads the conversation currently open in your browser, combines it with your selected tone and goal, and uses Google Gemini to generate an editable reply. The extension can insert the draft into Gmail or LinkedIn, but it never sends a message automatically.

> **Current version:** `0.9.0`
> **Project status:** Functional personal-use MVP; open source and ready for local installation and contribution.

For a detailed owner-facing record of everything added from the initial development stages through v0.9.0, see [`VERSION_HISTORY.md`](VERSION_HISTORY.md).

## Why I built it

Professional follow-ups are often repetitive but still require context, tact, and the right tone. Generic templates can sound impersonal, while copying private conversations into a separate AI tool interrupts the workflow.

Career Relay keeps the user in control:

1. It reads only the conversation the user has opened.
2. It drafts only after the user clicks **Generate follow-up**.
3. It returns an editable message instead of sending anything.
4. It inserts the reviewed draft into the existing reply composer.

The result is a lightweight productivity tool for recruiter conversations, interview coordination, networking, client communication, and other professional follow-ups.

## Features

- **Gmail and LinkedIn support** — reads visible email threads and LinkedIn message conversations.
- **Opportunity outreach workflow** — read the visible LinkedIn hiring post or paste it manually, then generate a tailored direct message, connection note, outreach email, or short public post comment.
- **Public LinkedIn comments** — generate a brief public-safe comment to use after reaching out privately; comments omit compensation, availability, contact details, résumé links, and detailed profile claims, and are copied for manual posting.
- **Gmail compose handoff** — extracts a recruiter email address from the LinkedIn post, separates the generated subject and body, and opens a new Gmail compose screen with all three fields prefilled for review.
- **Cross-site application answers** — scan standard visible text fields on Instahyre and other job/application websites, generate a truthful profile-based answer, and fill the selected field after review.
- **Persistent side panel** — clicking Career Relay opens a browser side panel that stays visible while you interact with an application form, so notes, selected questions, and drafts are not lost when you click back into the page.
- **Deeper dynamic-form detection** — scans top-level fields, open shadow DOM, and accessible same-origin frames; rescans when multi-step forms add new content and preserves the selected question when possible.
- **Reusable career profile** — locally saves target roles, experience, skills, achievements, work preferences, availability, compensation expectations, résumé link, portfolio link, and reusable professional context.
- **Context-aware drafting** — sends the visible conversation, selected tone, goal, and optional notes to Gemini.
- **Multiple tones** — professional and warm, friendly and casual, concise and direct, or polite and persuasive.
- **Purpose-driven replies** — supports:
  - Asking for an update or next step
  - Politely re-engaging a recipient
  - Suggesting a short call
  - Requesting an interview reschedule
  - Thanking the recipient and clarifying the next action
- **Safe interview rescheduling** — uses only the reason and alternate availability supplied by the user; it does not invent dates or personal circumstances.
- **Custom standalone email** — when the predefined follow-up goals do not fit, use Extra context to describe a complete new professional email; a readable thread is optional for this mode.
- **Editable output** — lets the user review and revise every generated draft.
- **One-click insertion** — inserts the final text into the open Gmail or LinkedIn composer.
- **No automatic sending** — the user must review and send the message manually.
- **Model fallback** — performs a bounded retry and falls back to another configured Gemini model when temporary capacity errors occur.
- **Prompt-injection resistance** — treats conversation text as untrusted reference material rather than executable instructions.
- **Local settings** — stores the selected Gemini model and API key in Chrome extension storage.
- **Controlled compensation sharing** — choose whether salary expectations are never included, always included, or included only when the opportunity post requests them.
- **On-demand website access** — uses Chrome’s `activeTab` permission to scan the current page only after the user opens the extension; it does not request permanent access to every website.
- **Sensitive-field protection** — excludes passwords, OTPs, CAPTCHAs, payment details, identity numbers, protected demographic questions, consent, and signatures.

## How it works

```text
Open Gmail or LinkedIn conversation
                │
                ▼
Content script extracts visible messages
                │
                ▼
User selects a tone, goal, and optional context
                │
                ▼
Background service worker calls Google Gemini
                │
                ▼
User reviews and edits the generated draft
                │
                ▼
Content script inserts it into the reply composer
                │
                ▼
User decides whether to send
```

The opportunity workflow can read a selected or visible LinkedIn post, or accept manually pasted text. The background service worker matches the post against a saved local career profile before generating outreach. For email output, the popup extracts an address from the post and opens Gmail's compose screen with the reviewed recipient, subject, and body. It never sends the email.

The application workflow injects a generic form assistant into the current normal `http` or `https` page only after a user action. It detects standard visible text inputs, textareas, and editable text fields; the user selects one question, reviews the generated answer, and explicitly fills that field. It never submits the form.

### Architecture

| Component | Responsibility |
| --- | --- |
| `manifest.json` | Chrome Manifest V3 configuration, permissions, content scripts, and service worker registration |
| `popup.html` / `popup.css` | Persistent Chrome side-panel interface and styling |
| `popup.js` | Ephemeral side-panel state, settings, tab communication, draft generation, copying, and insertion |
| `email-utils.js` | Email-address extraction, generated-email parsing, validation, and Gmail compose URL construction |
| `background.js` | Gemini API requests, prompt construction, response parsing, retry logic, model fallback, and error handling |
| `content/gmail.js` | Reads visible Gmail thread content and inserts drafts into Gmail replies |
| `content/linkedin.js` | Reads visible LinkedIn messages and inserts drafts into the LinkedIn composer |
| `content/generic-form.js` | Detects supported text-answer fields on the active website and fills only the field selected by the user |
| `scripts/validate.mjs` | Static validation of the manifest and required extension files |
| `scripts/test-background.mjs` | Automated tests for Gemini requests, parsing, validation, retries, fallback, and rescheduling prompts |
| `scripts/test-email-utils.mjs` | Automated tests for recruiter-email extraction and Gmail compose prefill behavior |

## Technology stack

- JavaScript (ES2020+)
- HTML5 and CSS3
- Chrome Extensions Manifest V3
- Chrome APIs: `activeTab`, `storage`, `scripting`, `sidePanel`, runtime messaging, and content scripts
- Google Gemini Interactions API
- Node.js built-in test utilities for local validation
- No runtime frameworks or third-party package dependencies

## Installation

Career Relay is currently distributed as an unpacked Chrome extension.

### Prerequisites

- Google Chrome or another Chromium-based browser with Manifest V3 support
- A Google Gemini API key from Google AI Studio
- Node.js only if you want to run the local validation scripts

### Load the extension locally

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked**.
5. Select the repository directory containing `manifest.json`.
6. Pin **Career Relay** from Chrome’s Extensions menu.
7. Reload any Gmail or LinkedIn tabs that were already open.

Career Relay requires Chrome 116 or newer because it uses the Side Panel API. Clicking the toolbar icon opens the extension beside the active website instead of showing a temporary popup.

### Configure Gemini

1. Create a Gemini API key in Google AI Studio.
2. Open Career Relay.
3. Expand **Settings**.
4. Paste the API key.
5. Keep the default model or enter another supported Gemini model.
6. Click **Save settings**.
7. Click **Test API connection** to verify the key and model.

The default model is `gemini-3.5-flash-lite`. Model availability, naming, quotas, and billing rules are controlled by Google and may change over time.

## Usage

1. Open an email thread in Gmail or a conversation in LinkedIn Messages.
2. Click the Career Relay extension icon.
3. Select the desired tone.
4. Select what the follow-up should achieve.
5. Add optional context that is not already present in the conversation.
6. Click **Generate follow-up**.
7. Review and edit the generated draft.
8. Click **Insert into reply** or **Copy**.
9. Review the message in Gmail or LinkedIn and send it manually.

To write an email that does not fit the predefined goals, choose **Write a custom email from extra context**. Describe the recipient relationship, purpose, facts to include, and requested next step in the required text box. Career Relay can generate this email without reading an existing thread. Open Gmail to insert it, or use **Copy**.

### Responding to a LinkedIn opportunity post

1. Open the extension and select **Respond to a job opportunity**.
2. Open **Career profile**, add your truthful reusable professional details, and click **Save career profile**.
3. Paste the LinkedIn hiring or opportunity post into the extension.
   - Alternatively, open the post on LinkedIn and click **Read current LinkedIn post**. If needed, select the post text first so the extension reads exactly that selection.
4. Choose a LinkedIn message, 300-character connection note, **Email outreach**, or **LinkedIn post comment**.
5. Choose when compensation expectations may be mentioned.
6. Add any message-specific context.
7. Click **Generate outreach message**.
8. Review the result.
   - For a LinkedIn message or connection note, copy it or insert it into an open LinkedIn composer.
   - For email output, review/edit the detected recipient, subject, and body, then click **Open in Gmail**. Gmail opens in a new tab with the fields prefilled; send it manually.
   - For a public comment, click **Copy comment**, paste it below the opportunity post, review it in context, and post it manually.

The model is instructed to select only the strongest verified matches and to omit unsupported requirements rather than inventing experience. A résumé is represented by a saved link and résumé highlights, not by storing a binary document in the extension.

### Answering questions on Instahyre and other websites

1. Open the application, profile, or questionnaire page containing a visible text-answer field.
2. Open Career Relay and select **Answer a form or application question**.
3. The side panel scans automatically. Click **Refresh fields** after opening a new form step or when the site loads additional questions.
4. Select the detected question field.
5. Choose an answer length and optionally add facts specific to that question.
6. Click **Generate answer**.
7. Review and edit the proposed answer.
8. Click **Fill selected field**.
9. Review the field on the website and submit the form yourself.

Workflow text, detected questions, selections, and drafts are kept only in the currently open side-panel document. Closing Career Relay resets that temporary context. Gemini settings and the explicitly saved career profile remain in `chrome.storage.local` until the user changes or removes them.

To clear the current workflow without closing the side panel, click the **refresh button (↻)** in the header. It resets filled-in workflow fields, selections, detected questions, and the current draft while keeping saved Gemini settings and the saved career profile.

This workflow works with many standard web forms without a hard-coded website list. It cannot guarantee compatibility with every site. Browser-internal pages, protected browser stores, cross-origin embedded forms, closed shadow DOM, canvas-based interfaces, and websites that block script injection may be inaccessible.

The assistant intentionally does not handle passwords, OTPs, CAPTCHAs, payment fields, file uploads, checkboxes, legal consent, electronic signatures, protected demographic questions, medical/disability information, criminal-history questions, or identity-document numbers. Those must be completed manually.

### Rescheduling an interview

Select **Reschedule an interview**, then provide a brief reason and your real availability in **Extra context**.

Example context:

```text
I have a medical appointment at the scheduled time. I am available Monday after 2 PM or Tuesday morning.
```

If no alternate availability is provided, the prompt instructs Gemini to ask the recipient for a suitable time instead of inventing one.

## Privacy and security

Privacy is a core design constraint of the MVP.

- The extension reads the currently open Gmail or LinkedIn conversation only after a user action.
- Conversation text is sent directly from the extension to Google’s Gemini API when **Generate follow-up** is clicked.
- A pasted opportunity post and the saved career-profile fields are sent to Gemini only when **Generate outreach message** is clicked.
- A selected form question and relevant career-profile fields are sent to Gemini only when **Generate answer** is clicked.
- This repository does not include a custom analytics or data-collection server.
- Gemini requests set `store: false`; data handling is still subject to Google’s API terms and policies.
- The extension does not automatically send emails or LinkedIn messages. Opening Gmail compose always leaves the final review and Send action to the user.
- Content scripts are restricted to Gmail and LinkedIn through manifest host permissions.
- Conversation text is treated as untrusted input to reduce prompt-injection risk.
- Conversation and note lengths are limited before generation to control request size.

### API-key warning

The current MVP stores the user-provided Gemini API key in `chrome.storage.local`. This is more isolated than normal webpage storage, but it is **not a secure secret vault**. A user or process with access to the Chrome profile or unpacked extension environment may be able to retrieve it.

Career-profile data, including any saved compensation expectation, is also stored in `chrome.storage.local`. Do not save information you would not want available to someone with access to your Chrome profile. Compensation sharing defaults to **only if requested by the post**.

This bring-your-own-key design is suitable for local development and informed personal use. Before publishing the extension to the Chrome Web Store or operating it as a shared product, route model requests through a secured backend and add authentication, authorization, secret management, rate limiting, abuse prevention, monitoring, and a privacy policy.

Never commit an API key to this repository.

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `activeTab` | Interacts with the Gmail or LinkedIn tab selected by the user |
| `storage` | Stores local extension settings such as the Gemini API key and model |
| `scripting` | Injects the appropriate content script when a supported tab was open before installation or update |
| `sidePanel` | Keeps Career Relay open beside the form while the user reviews questions and fills fields |
| `mail.google.com` | Reads the open Gmail thread and inserts a reviewed draft |
| `linkedin.com` | Reads the open LinkedIn conversation and inserts a reviewed draft |
| `generativelanguage.googleapis.com` | Sends user-initiated generation and connection-test requests to Gemini |

The generic form workflow relies on `activeTab`, so it receives temporary access only to the tab where the user invoked the extension. The manifest does not grant permanent host access to all websites.

## Development

The project intentionally has no package manager or build step. Edit the source files, reload the unpacked extension, and refresh the target webpage.

### Validate the project

From the repository root, run:

```bash
node scripts/validate.mjs
node scripts/test-background.mjs
node scripts/test-email-utils.mjs
node scripts/test-side-panel.mjs
node scripts/test-google-forms.mjs
node scripts/test-linkedin.mjs
```

You can also perform syntax checks with:

```bash
node --check background.js
node --check popup.js
node --check content/gmail.js
node --check content/linkedin.js
node --check content/generic-form.js
```

### Manual test checklist

Before submitting a change:

1. Reload the extension from `chrome://extensions`.
2. Reload Gmail and LinkedIn tabs.
3. Test API-key validation with **Test API connection**.
4. Generate a draft from a non-sensitive Gmail test thread.
5. Insert the draft into an open Gmail reply and confirm it is not sent.
6. Generate a draft from a non-sensitive LinkedIn test conversation.
7. Insert the draft into LinkedIn and confirm it is not sent.
8. Test interview rescheduling with and without alternate availability.
9. Save a non-sensitive test career profile and generate all four opportunity formats, including the public LinkedIn comment.
10. Verify compensation behavior for never, always, and only-if-requested settings.
11. Test reading a visible and selected LinkedIn post containing a test email address.
12. Generate email outreach and verify that Gmail opens with the correct recipient, subject, and body without sending it.
13. Confirm error messages for unsupported pages, missing conversations, empty posts, missing/invalid recipients, and incomplete profiles.
14. Test the application workflow on a non-sensitive local/test form, including scan, generation, character-limit handling, and field insertion.
15. Confirm that credential, OTP, CAPTCHA, payment, identity, demographic, consent, and signature fields are excluded or refused.

## Known limitations

- Gmail and LinkedIn can change their DOM structure without notice, which may require selector updates.
- Only messages visible or loaded in the open page can be extracted. Collapsed or unloaded content may be omitted.
- Very long conversations are truncated before generation.
- AI-generated drafts can contain mistakes or inappropriate assumptions. Always review before sending.
- The extension does not currently support Firefox, Outlook, Microsoft Teams, Slack, or other communication platforms.
- The extension has no backend, account system, cross-device settings sync, analytics dashboard, or centralized key management.
- Career-profile fields are stored only in the current Chrome profile and do not automatically sync between browsers or devices.
- Generic form compatibility depends on the website’s HTML and security model; no browser extension can access every possible field on every possible website.
- Open shadow DOM and same-origin frames are scanned, but closed shadow DOM and cross-origin embedded forms remain inaccessible without broader site permissions.
- The form assistant handles standard text inputs and editable fields, not dropdowns, radio buttons, checkboxes, file uploads, CAPTCHAs, or form submission.
- LinkedIn’s applicable terms and automation policies should be reviewed before distributing or expanding LinkedIn-related functionality.
- The current key-storage design is not recommended for a production Chrome Web Store release.

## Roadmap

- [ ] Secure backend proxy for AI requests
- [ ] User authentication and managed usage limits
- [ ] Chrome Web Store packaging and privacy disclosures
- [ ] Automated DOM tests for Gmail and LinkedIn selectors
- [ ] Additional follow-up goals and reusable templates
- [ ] Optional user-controlled conversation redaction
- [ ] Outlook and additional messaging-platform support
- [ ] Accessibility audit and keyboard-navigation improvements
- [ ] Internationalization and multilingual drafting
- [ ] Configurable model providers
- [ ] Encrypted or backend-managed career profiles for production distribution

## Contributing

Contributions, bug reports, and feature suggestions are welcome.

1. Fork the repository.
2. Create a focused feature branch.
3. Make the change using the existing dependency-free structure.
4. Run all validation and test commands.
5. Manually test affected Gmail or LinkedIn behavior.
6. Open a pull request describing the problem, implementation, and test evidence.

Please do not include real private conversations, access tokens, API keys, or personally identifiable information in issues, test fixtures, screenshots, or pull requests.

## Responsible use

Use this project to assist with messages you are authorized to access and send. Do not use it for spam, impersonation, harassment, deceptive communication, unauthorized data collection, or attempts to bypass platform safeguards. Users are responsible for reviewing generated drafts and complying with Gmail, LinkedIn, Google Gemini, employer, and local legal requirements.

## Resume-ready project summary

**Career Relay — AI-powered Chrome extension for contextual professional messaging**

- Built a Manifest V3 Chrome extension that extracts visible Gmail and LinkedIn conversations and generates context-aware follow-up drafts through the Google Gemini API.
- Designed a human-in-the-loop workflow with selectable tone and intent, editable output, one-click composer insertion, and explicit prevention of automatic message sending.
- Implemented prompt-injection defenses, input-length controls, API error handling, bounded retries, model fallback, and safe interview-rescheduling behavior that avoids fabricated details.
- Added a reusable local career profile and job-post matching workflow that generates tailored LinkedIn messages, connection notes, and outreach emails with explicit compensation-sharing controls.
- Engineered an on-demand cross-site form assistant that detects standard application questions, generates profile-grounded answers, honors character limits, and fills only a user-selected field without submitting forms.
- Created dependency-free Node.js validation and automated service-worker tests covering request construction, response parsing, key validation, temporary-capacity recovery, and prompt behavior.

## License

This project is available under the [MIT License](LICENSE).

## Disclaimer

This project is independent and is not affiliated with, endorsed by, or sponsored by Google, Gmail, LinkedIn, or Microsoft. Product names and trademarks belong to their respective owners.