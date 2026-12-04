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

console.log("✓ Gemini request, parsing, validation, retry, and fallback tests passed.");

function dispatch(message) {
  return new Promise((resolve, reject) => {
    const keepChannelOpen = listener(message, {}, resolve);
    if (!keepChannelOpen) reject(new Error(`Listener did not accept ${message.type}.`));
  });
}