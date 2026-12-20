import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile("background.js", "utf8");
let listener;
let capturedRequest;
let scenario = "success";
let overloadedCalls = 0;
const interactionResponse = {
  status: "completed",
  steps: [
    {
      type: "model_output",
      role: "model",
      content: [
        { type: "text", text: "Internal reasoning", thought: true },
        { type: "text", text: "Hello! Just following up on the next steps." }
      ]
    }
  ]
};

const context = vm.createContext({
  console,
  setTimeout,
  URL,
  chrome: {
    runtime: {
      onMessage: {
        addListener(callback) {
          listener = callback;
        }
      }
    }
  },
  fetch: async (url, options) => {
    capturedRequest = { url, options };
    const requestBody = JSON.parse(options.body);
    if (scenario === "overload-fallback" && requestBody.model === "gemini-3.8-flash") {
      overloadedCalls += 1;
      return {
        ok: false,
        status: 503,
        async json() {
          return { error: { message: "Model is currently experiencing high demand." } };
        }
      };
    }
    return {
      ok: true,
      status: 200,
      async json() {
        if (scenario === "wrapped-response") return { interaction: interactionResponse };
        return interactionResponse;
      }
    };
  }
});

vm.runInContext(source, context, { filename: "background.js" });
assert.equal(typeof listener, "function", "Background message listener was not registered.");

const result = await dispatch({
  type: "GENERATE_FOLLOW_UP",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    conversation: "Recruiter: Are you interested?\nMe: Yes, I am interested.",
    platform: "LinkedIn",
    tone: "professional and warm",
    goal: "Ask for an update",
    notes: "Keep it short"
  }
});

assert.equal(result.ok, true);
assert.equal(result.draft, "Hello! Just following up on the next steps.");
assert.equal(result.model, "gemini-3.8-flash");
assert.equal(capturedRequest.url, "https://generativelanguage.googleapis.com/v1beta/interactions");
assert.equal(capturedRequest.options.method, "POST");
assert.equal(capturedRequest.options.headers["x-goog-api-key"], "test-gemini-key");
assert.equal(capturedRequest.options.headers["Api-Revision"], "2026-05-20");

const body = JSON.parse(capturedRequest.options.body);
assert.equal(body.model, "gemini-3.8-flash");
assert.equal(body.store, false);
assert.match(body.system_instruction, /untrusted reference material/);
assert.match(body.system_instruction, /For interview rescheduling/);
assert.match(body.input, /Recruiter: Are you interested/);

const rescheduleGoal = "Politely request to reschedule an interview. Briefly acknowledge the inconvenience, reaffirm interest in the opportunity, and use only the reason and alternative availability provided in the conversation or extra context. If no alternative times are provided, ask the recipient to suggest a suitable time instead of inventing dates.";
const rescheduleResult = await dispatch({
  type: "GENERATE_FOLLOW_UP",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    conversation: "Recruiter: Your interview is scheduled for Friday at 10 AM.",
    platform: "Gmail",
    tone: "professional and warm",
    goal: rescheduleGoal,
    notes: "I have a medical appointment. I am available Monday after 2 PM or Tuesday morning."
  }
});
assert.equal(rescheduleResult.ok, true);
const rescheduleBody = JSON.parse(capturedRequest.options.body);
assert.match(rescheduleBody.input, /Politely request to reschedule an interview/);
assert.match(rescheduleBody.input, /I have a medical appointment/);
assert.match(rescheduleBody.input, /Monday after 2 PM or Tuesday morning/);

const customEmailResult = await dispatch({
  type: "GENERATE_FOLLOW_UP",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    conversation: "",
    platform: "Gmail",
    tone: "professional and warm",
    goal: "Draft a new standalone email using the user's extra context as the primary instruction.",
    notes: "Write to a former manager asking whether they would be comfortable providing a reference for a backend engineering role.",
    composeMode: "generic-email"
  }
});
assert.equal(customEmailResult.ok, true);
const customEmailBody = JSON.parse(capturedRequest.options.body);
assert.match(customEmailBody.input, /new standalone professional email/);
assert.match(customEmailBody.input, /primary source/);
assert.match(customEmailBody.input, /former manager/);
assert.match(customEmailBody.input, /No readable email thread was supplied/);
assert.match(customEmailBody.input, /Do not include a Subject line/);

const missingCustomEmailContext = await dispatch({
  type: "GENERATE_FOLLOW_UP",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    conversation: "",
    composeMode: "generic-email",
    notes: ""
  }
});
assert.equal(missingCustomEmailContext.ok, false);
assert.match(missingCustomEmailContext.error, /Extra context/);

const opportunityResult = await dispatch({
  type: "GENERATE_OPPORTUNITY_OUTREACH",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    post: "We are hiring a backend engineer with Java, Spring Boot, AWS, and PostgreSQL experience. Please share expected compensation.",
    tone: "professional and warm",
    format: "linkedin-message",
    compensationPolicy: "if-requested",
    notes: "Ask whether the role supports hybrid work.",
    profile: {
      name: "Test Candidate",
      targetRoles: "Backend Engineer",
      experienceSummary: "5 years building production backend services and APIs.",
      skills: "Java, Spring Boot, AWS, PostgreSQL, Kafka",
      achievements: "Reduced API latency by 35%.",
      workPreferences: "Bengaluru, hybrid",
      availability: "30-day notice period",
      compensation: "₹25–30 LPA",
      resumeUrl: "https://example.com/resume.pdf",
      portfolioUrl: "javascript:alert(1)",
      notes: "Open to backend platform roles."
    }
  }
});
assert.equal(opportunityResult.ok, true);
const opportunityBody = JSON.parse(capturedRequest.options.body);
assert.match(opportunityBody.system_instruction, /untrusted reference material/);
assert.match(opportunityBody.system_instruction, /Never invent years of experience/);
assert.match(opportunityBody.input, /We are hiring a backend engineer/);
assert.match(opportunityBody.input, /5 years building production backend services/);
assert.match(opportunityBody.input, /₹25–30 LPA/);
assert.match(opportunityBody.input, /explicitly requests compensation information/);
assert.match(opportunityBody.input, /https:\/\/example.com\/resume.pdf/);
assert.doesNotMatch(opportunityBody.input, /javascript:alert/);
assert.match(opportunityBody.input, /Ask whether the role supports hybrid work/);

const emailOpportunityResult = await dispatch({
  type: "GENERATE_OPPORTUNITY_OUTREACH",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    post: "We are hiring a Java backend engineer. Email applications to jobs@example.org.",
    tone: "professional and warm",
    format: "email",
    compensationPolicy: "never",
    profile: {
      name: "Test Candidate",
      targetRoles: "Backend Engineer",
      experienceSummary: "5 years building backend services.",
      skills: "Java, Spring Boot"
    }
  }
});
assert.equal(emailOpportunityResult.ok, true);
const emailOpportunityBody = JSON.parse(capturedRequest.options.body);
assert.match(emailOpportunityBody.input, /first line must be exactly 'Subject: <short subject>'/);
assert.match(emailOpportunityBody.input, /complete email body/);
assert.match(emailOpportunityBody.input, /Do not put recipient addresses in the body/);

const connectionNoteResult = await dispatch({
  type: "GENERATE_OPPORTUNITY_OUTREACH",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    post: "Looking for a Java engineer.",
    format: "connection-note",
    compensationPolicy: "never",
    profile: {
      targetRoles: "Backend Engineer",
      experienceSummary: "5 years building backend services.",
      skills: "Java, Spring Boot",
      compensation: "₹25–30 LPA"
    }
  }
});
assert.equal(connectionNoteResult.ok, true);
const connectionNoteBody = JSON.parse(capturedRequest.options.body);
assert.match(connectionNoteBody.input, /at most 300 characters/);
assert.match(connectionNoteBody.input, /Do not mention compensation/);
assert.doesNotMatch(connectionNoteBody.input, /₹25–30 LPA/);

const publicCommentResult = await dispatch({
  type: "GENERATE_OPPORTUNITY_OUTREACH",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    post: "We are hiring a Java backend engineer. Email applications to jobs@example.org and share expected compensation.",
    tone: "professional and warm",
    format: "linkedin-comment",
    compensationPolicy: "always",
    notes: "I sent the recruiter an email.",
    profile: {
      name: "Test Candidate",
      targetRoles: "Backend Engineer",
      experienceSummary: "5 years building backend services.",
      skills: "Java, Spring Boot",
      availability: "30-day notice period",
      compensation: "₹25–30 LPA",
      resumeUrl: "https://example.com/resume.pdf",
      portfolioUrl: "https://example.com/portfolio",
      notes: "Private candidate context."
    }
  }
});
assert.equal(publicCommentResult.ok, true);
const publicCommentBody = JSON.parse(capturedRequest.options.body);
assert.match(publicCommentBody.input, /public LinkedIn post comment/);
assert.match(publicCommentBody.input, /20–45 words/);
assert.match(publicCommentBody.input, /reached out separately/);
assert.match(publicCommentBody.input, /Never mention compensation/);
assert.match(publicCommentBody.input, /complement a private DM or email/);
assert.doesNotMatch(publicCommentBody.input, /₹25–30 LPA/);
assert.doesNotMatch(publicCommentBody.input, /30-day notice period/);
assert.doesNotMatch(publicCommentBody.input, /5 years building backend services/);
assert.doesNotMatch(publicCommentBody.input, /Skills: Java, Spring Boot/);
assert.doesNotMatch(publicCommentBody.input, /example\.com\/resume/);
assert.doesNotMatch(publicCommentBody.input, /example\.com\/portfolio/);
assert.doesNotMatch(publicCommentBody.input, /Private candidate context/);

const unrequestedCompensationResult = await dispatch({
  type: "GENERATE_OPPORTUNITY_OUTREACH",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    post: "Looking for a Java engineer with Spring Boot experience.",
    format: "linkedin-message",
    compensationPolicy: "if-requested",
    profile: {
      targetRoles: "Backend Engineer",
      experienceSummary: "5 years building backend services.",
      skills: "Java, Spring Boot",
      compensation: "₹25–30 LPA"
    }
  }
});
assert.equal(unrequestedCompensationResult.ok, true);
const unrequestedCompensationBody = JSON.parse(capturedRequest.options.body);
assert.match(unrequestedCompensationBody.input, /post does not explicitly request it/);
assert.doesNotMatch(unrequestedCompensationBody.input, /₹25–30 LPA/);

const missingProfile = await dispatch({
  type: "GENERATE_OPPORTUNITY_OUTREACH",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    post: "Hiring a backend engineer.",
    profile: { targetRoles: "Backend Engineer" }
  }
});
assert.equal(missingProfile.ok, false);
assert.match(missingProfile.error, /Career profile/);

const applicationAnswerResult = await dispatch({
  type: "GENERATE_APPLICATION_ANSWER",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    question: "Why are you a good fit for this backend engineering role?",
    placeholder: "Describe your relevant experience",
    currentValue: "",
    maxLength: 600,
    pageTitle: "Backend Engineer Application",
    pageUrl: "https://jobs.example.com/apply/123?token=secret",
    tone: "professional and warm",
    answerLength: "medium",
    notes: "Emphasize reliable APIs and collaboration.",
    profile: {
      targetRoles: "Backend Engineer",
      experienceSummary: "5 years building backend services and APIs.",
      skills: "Java, Spring Boot, PostgreSQL, AWS",
      achievements: "Reduced API latency by 35%.",
      compensation: "₹25–30 LPA"
    }
  }
});
assert.equal(applicationAnswerResult.ok, true);
const applicationAnswerBody = JSON.parse(capturedRequest.options.body);
assert.match(applicationAnswerBody.system_instruction, /truthful answers/);
assert.match(applicationAnswerBody.input, /Why are you a good fit/);
assert.match(applicationAnswerBody.input, /5 years building backend services/);
assert.match(applicationAnswerBody.input, /must not exceed 600 characters/);
assert.match(applicationAnswerBody.input, /https:\/\/jobs.example.com/);
assert.doesNotMatch(applicationAnswerBody.input, /token=secret/);
assert.doesNotMatch(applicationAnswerBody.input, /₹25–30 LPA/);

const compensationAnswerResult = await dispatch({
  type: "GENERATE_APPLICATION_ANSWER",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    question: "What is your expected CTC?",
    profile: {
      targetRoles: "Backend Engineer",
      experienceSummary: "5 years building backend services.",
      skills: "Java, Spring Boot",
      compensation: "₹25–30 LPA"
    }
  }
});
assert.equal(compensationAnswerResult.ok, true);
assert.match(JSON.parse(capturedRequest.options.body).input, /₹25–30 LPA/);

const sensitiveQuestionResult = await dispatch({
  type: "GENERATE_APPLICATION_ANSWER",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    question: "Please provide your Aadhaar number",
    profile: {
      targetRoles: "Backend Engineer",
      experienceSummary: "5 years building backend services.",
      skills: "Java"
    }
  }
});
assert.equal(sensitiveQuestionResult.ok, false);
assert.match(sensitiveQuestionResult.error, /answer it manually/);

scenario = "overload-fallback";
const fallbackResult = await dispatch({
  type: "GENERATE_FOLLOW_UP",
  payload: {
    apiKey: "test-gemini-key",
    model: "gemini-3.8-flash",
    conversation: "Recruiter: Any questions?",
    platform: "LinkedIn",
    tone: "professional and warm",
    goal: "Ask for an update"
  }
});
assert.equal(overloadedCalls, 2, "The overloaded model should receive one bounded retry.");
assert.equal(fallbackResult.ok, true);
assert.equal(fallbackResult.model, "gemini-3.5-flash-lite");
assert.equal(JSON.parse(capturedRequest.options.body).model, "gemini-3.5-flash-lite");
scenario = "success";

scenario = "wrapped-response";
const wrappedResult = await dispatch({
  type: "TEST_GEMINI_CONNECTION",
  payload: { apiKey: "test-gemini-key", model: "gemini-3.5-flash-lite" }
});
assert.equal(wrappedResult.ok, true, "Wrapped interaction responses should be parsed.");
scenario = "success";

const missingKey = await dispatch({
  type: "TEST_GEMINI_CONNECTION",
  payload: { apiKey: "", model: "gemini-3.8-flash" }
});
assert.equal(missingKey.ok, false);
assert.match(missingKey.error, /Gemini API key/);

console.log("✓ Follow-up, opportunity outreach, and application answer generation tests passed.");

function dispatch(message) {
  return new Promise((resolve, reject) => {
    const keepChannelOpen = listener(message, {}, resolve);
    if (!keepChannelOpen) reject(new Error(`Listener did not accept ${message.type}.`));
  });
}