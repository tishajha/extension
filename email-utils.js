(function exposeEmailUtils(globalObject) {
  const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;

  function extractEmailAddresses(text) {
    const matches = String(text || "").match(EMAIL_PATTERN) || [];
    return [...new Set(matches.map((email) => email.toLowerCase()))];
  }

  function parseGeneratedEmail(text, fallbackSubject = "Job opportunity inquiry") {
    const normalized = String(text || "").replace(/\r\n/g, "\n").trim();
    const lines = normalized.split("\n");
    const subjectIndex = lines.findIndex((line) => /^\s*subject\s*:/i.test(line));
    let subject = fallbackSubject;
    let body = normalized;

    if (subjectIndex >= 0) {
      subject = lines[subjectIndex].replace(/^\s*subject\s*:\s*/i, "").trim() || fallbackSubject;
      body = lines.filter((_line, index) => index !== subjectIndex).join("\n").trim();
    }

    return {
      subject: subject.slice(0, 180),
      body
    };
  }

  function isValidEmailAddress(value) {
    const text = String(value || "").trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
  }

  function buildGmailComposeUrl({ to, subject, body }) {
    if (!isValidEmailAddress(to)) throw new Error("Enter a valid recipient email address.");
    if (!String(body || "").trim()) throw new Error("Generate or enter an email body first.");

    const url = new URL("https://mail.google.com/mail/");
    url.searchParams.set("view", "cm");
    url.searchParams.set("fs", "1");
    url.searchParams.set("tf", "1");
    url.searchParams.set("to", String(to).trim());
    url.searchParams.set("su", String(subject || "").trim());
    url.searchParams.set("body", String(body).trim());
    return url.href;
  }

  globalObject.CareerRelayEmailUtils = {
    extractEmailAddresses,
    parseGeneratedEmail,
    isValidEmailAddress,
    buildGmailComposeUrl
  };
})(globalThis);