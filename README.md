# Follow-Up Copilot

AI-assisted follow-up drafting for Gmail and LinkedIn, directly inside Chrome.

Follow-Up Copilot reads the conversation currently open in your browser, combines it with your selected tone and goal, and uses Google Gemini to generate an editable reply. The extension can insert the draft into Gmail or LinkedIn, but it never sends a message automatically.

> **Current version:** `0.5.2`  
> **Project status:** Functional personal-use MVP; open source and ready for local installation and contribution.

## Why I built it

Professional follow-ups are often repetitive but still require context, tact, and the right tone. Generic templates can sound impersonal, while copying private conversations into a separate AI tool interrupts the workflow.

Follow-Up Copilot keeps the user in control:

1. It reads only the conversation the user has opened.
2. It drafts only after the user clicks **Generate follow-up**.
3. It returns an editable message instead of sending anything.
4. It inserts the reviewed draft into the existing reply composer.

The result is a lightweight productivity tool for recruiter conversations, interview coordination, networking, client communication, and other professional follow-ups.

## Features

- **Gmail and LinkedIn support** — reads visible email threads and LinkedIn message conversations.
- **Context-aware drafting** — sends the visible conversation, selected tone, goal, and optional notes to Gemini.
- **Multiple tones** — professional and warm, friendly and casual, concise and direct, or polite and persuasive.
- **Purpose-driven replies** — supports:
  - Asking for an update or next step
  - Politely re-engaging a recipient
  - Suggesting a short call
  - Requesting an interview reschedule
  - Thanking the recipient and clarifying the next action
- **Safe interview rescheduling** — uses only the reason and alternate availability supplied by the user; it does not invent dates or personal circumstances.
- **Editable output** — lets the user review and revise every generated draft.
- **One-click insertion** — inserts the final text into the open Gmail or LinkedIn composer.
- **No automatic sending** — the user must review and send the message manually.
- **Model fallback** — performs a bounded retry and falls back to another configured Gemini model when temporary capacity errors occur.
- **Prompt-injection resistance** — treats conversation text as untrusted reference material rather than executable instructions.
- **Local settings** — stores the selected Gemini model and API key in Chrome extension storage.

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

### Architecture

| Component | Responsibility |
| --- | --- |
| `manifest.json` | Chrome Manifest V3 configuration, permissions, content scripts, and service worker registration |
| `popup.html` / `popup.css` | Extension interface and styling |
| `popup.js` | Popup state, settings, tab communication, draft generation, copying, and insertion |
| `background.js` | Gemini API requests, prompt construction, response parsing, retry logic, model fallback, and error handling |
| `content/gmail.js` | Reads visible Gmail thread content and inserts drafts into Gmail replies |
| `content/linkedin.js` | Reads visible LinkedIn messages and inserts drafts into the LinkedIn composer |
| `scripts/validate.mjs` | Static validation of the manifest and required extension files |
| `scripts/test-background.mjs` | Automated tests for Gemini requests, parsing, validation, retries, fallback, and rescheduling prompts |

## Technology stack

- JavaScript (ES2020+)
- HTML5 and CSS3
- Chrome Extensions Manifest V3
- Chrome APIs: `activeTab`, `storage`, `scripting`, runtime messaging, and content scripts
- Google Gemini Interactions API
- Node.js built-in test utilities for local validation
- No runtime frameworks or third-party package dependencies

## Installation

Follow-Up Copilot is currently distributed as an unpacked Chrome extension.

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
6. Pin **Follow-Up Copilot** from Chrome’s Extensions menu.
7. Reload any Gmail or LinkedIn tabs that were already open.

### Configure Gemini

1. Create a Gemini API key in Google AI Studio.
2. Open Follow-Up Copilot.
3. Expand **Settings**.
4. Paste the API key.
5. Keep the default model or enter another supported Gemini model.
6. Click **Save settings**.
7. Click **Test API connection** to verify the key and model.

The default model is `gemini-3.5-flash-lite`. Model availability, naming, quotas, and billing rules are controlled by Google and may change over time.

## Usage

1. Open an email thread in Gmail or a conversation in LinkedIn Messages.
2. Click the Follow-Up Copilot extension icon.
3. Select the desired tone.
4. Select what the follow-up should achieve.
5. Add optional context that is not already present in the conversation.
6. Click **Generate follow-up**.
7. Review and edit the generated draft.
8. Click **Insert into reply** or **Copy**.
9. Review the message in Gmail or LinkedIn and send it manually.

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
- This repository does not include a custom analytics or data-collection server.
- Gemini requests set `store: false`; data handling is still subject to Google’s API terms and policies.
- The extension does not automatically send emails or LinkedIn messages.
- Content scripts are restricted to Gmail and LinkedIn through manifest host permissions.
- Conversation text is treated as untrusted input to reduce prompt-injection risk.
- Conversation and note lengths are limited before generation to control request size.

### API-key warning

The current MVP stores the user-provided Gemini API key in `chrome.storage.local`. This is more isolated than normal webpage storage, but it is **not a secure secret vault**. A user or process with access to the Chrome profile or unpacked extension environment may be able to retrieve it.

This bring-your-own-key design is suitable for local development and informed personal use. Before publishing the extension to the Chrome Web Store or operating it as a shared product, route model requests through a secured backend and add authentication, authorization, secret management, rate limiting, abuse prevention, monitoring, and a privacy policy.

Never commit an API key to this repository.

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `activeTab` | Interacts with the Gmail or LinkedIn tab selected by the user |
| `storage` | Stores local extension settings such as the Gemini API key and model |
| `scripting` | Injects the appropriate content script when a supported tab was open before installation or update |
| `mail.google.com` | Reads the open Gmail thread and inserts a reviewed draft |
| `linkedin.com` | Reads the open LinkedIn conversation and inserts a reviewed draft |
| `generativelanguage.googleapis.com` | Sends user-initiated generation and connection-test requests to Gemini |

## Development

The project intentionally has no package manager or build step. Edit the source files, reload the unpacked extension, and refresh the target webpage.

### Validate the project

From the repository root, run:

```bash
node scripts/validate.mjs
node scripts/test-background.mjs
```

You can also perform syntax checks with:

```bash
node --check background.js
node --check popup.js
node --check content/gmail.js
node --check content/linkedin.js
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
9. Confirm error messages for unsupported pages and missing conversations.

## Known limitations

- Gmail and LinkedIn can change their DOM structure without notice, which may require selector updates.
- Only messages visible or loaded in the open page can be extracted. Collapsed or unloaded content may be omitted.
- Very long conversations are truncated before generation.
- AI-generated drafts can contain mistakes or inappropriate assumptions. Always review before sending.
- The extension does not currently support Firefox, Outlook, Microsoft Teams, Slack, or other communication platforms.
- The extension has no backend, account system, cross-device settings sync, analytics dashboard, or centralized key management.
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

**Follow-Up Copilot — AI-powered Chrome extension for contextual professional messaging**

- Built a Manifest V3 Chrome extension that extracts visible Gmail and LinkedIn conversations and generates context-aware follow-up drafts through the Google Gemini API.
- Designed a human-in-the-loop workflow with selectable tone and intent, editable output, one-click composer insertion, and explicit prevention of automatic message sending.
- Implemented prompt-injection defenses, input-length controls, API error handling, bounded retries, model fallback, and safe interview-rescheduling behavior that avoids fabricated details.
- Created dependency-free Node.js validation and automated service-worker tests covering request construction, response parsing, key validation, temporary-capacity recovery, and prompt behavior.

## License

This project is available under the [MIT License](LICENSE).

## Disclaimer

This project is independent and is not affiliated with, endorsed by, or sponsored by Google, Gmail, LinkedIn, or Microsoft. Product names and trademarks belong to their respective owners.