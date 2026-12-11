import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile("email-utils.js", "utf8");
const context = vm.createContext({ URL });
vm.runInContext(source, context, { filename: "email-utils.js" });

const utils = context.CareerRelayEmailUtils;
assert.ok(utils, "Email utilities were not exposed.");

const emails = utils.extractEmailAddresses(
  "Apply at Recruiter.Name@Example.com or recruiter.name@example.com. CC jobs@example.org."
);
assert.equal(JSON.stringify(emails), JSON.stringify(["recruiter.name@example.com", "jobs@example.org"]));

const parsed = utils.parseGeneratedEmail(
  "Subject: Backend Engineer opportunity\n\nHi Akanksha,\n\nI am interested in the role.\n\nBest,\nTisha"
);
assert.equal(parsed.subject, "Backend Engineer opportunity");
assert.equal(parsed.body, "Hi Akanksha,\n\nI am interested in the role.\n\nBest,\nTisha");

const fallback = utils.parseGeneratedEmail("Hi,\n\nI am interested.", "Interest in Backend Engineer role");
assert.equal(fallback.subject, "Interest in Backend Engineer role");
assert.equal(fallback.body, "Hi,\n\nI am interested.");

const composeUrl = new URL(utils.buildGmailComposeUrl({
  to: "jobs@example.org",
  subject: "Backend & API role",
  body: "Hello,\n\nI am interested in the role."
}));
assert.equal(composeUrl.origin, "https://mail.google.com");
assert.equal(composeUrl.searchParams.get("view"), "cm");
assert.equal(composeUrl.searchParams.get("fs"), "1");
assert.equal(composeUrl.searchParams.get("to"), "jobs@example.org");
assert.equal(composeUrl.searchParams.get("su"), "Backend & API role");
assert.equal(composeUrl.searchParams.get("body"), "Hello,\n\nI am interested in the role.");

assert.throws(
  () => utils.buildGmailComposeUrl({ to: "not-an-email", subject: "Test", body: "Hello" }),
  /valid recipient/
);

console.log("✓ Email extraction, parsing, validation, and Gmail compose URL tests passed.");