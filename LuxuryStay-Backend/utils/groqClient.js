/*
  Groq client (OpenAI-compatible Chat Completions API).
  - No extra npm package: uses the built-in fetch of Node 18+.
  - Automatic fallback to a smaller model when the main one is rate limited.
  - JSON mode helper that always returns a parsed object or throws AIError.
*/

const GROQ_URL =
  process.env.GROQ_API_URL || "https://api.groq.com/openai/v1/chat/completions";

class AIError extends Error {
  constructor(message, statusCode = 502, code = "AI_ERROR") {
    super(message);
    this.name = "AIError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

const DEFAULT_MODEL = "openai/gpt-oss-120b";
const DEFAULT_FALLBACK_MODEL = "openai/gpt-oss-20b";

// Groq retired these models (Aug 2026). Old .env files are upgraded automatically.
const RETIRED_MODELS = {
  "llama-3.3-70b-versatile": DEFAULT_MODEL,
  "llama-3.1-8b-instant": DEFAULT_FALLBACK_MODEL,
  "llama3-70b-8192": DEFAULT_MODEL,
  "llama3-8b-8192": DEFAULT_FALLBACK_MODEL
};

const resolveModel = (name, fallback) => {
  const value = String(name || "").trim() || fallback;
  return RETIRED_MODELS[value] || value;
};

const getConfig = () => ({
  apiKey: process.env.GROQ_API_KEY || "",
  model: resolveModel(process.env.GROQ_MODEL, DEFAULT_MODEL),
  fallbackModel: resolveModel(process.env.GROQ_FALLBACK_MODEL, DEFAULT_FALLBACK_MODEL),
  timeoutMs: Number(process.env.GROQ_TIMEOUT_MS) || 25000
});

const isReasoningModel = (name) => /gpt-oss|qwen3|deepseek-r1/i.test(String(name));

const isConfigured = () => Boolean(getConfig().apiKey);

const callGroq = async (body, timeoutMs, apiKey) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const message = data?.error?.message || `Groq request failed (${response.status})`;
      const error = new AIError(message, response.status, "GROQ_HTTP");
      error.upstreamStatus = response.status;
      throw error;
    }

    return data;
  } catch (error) {
    if (error instanceof AIError) throw error;

    if (error.name === "AbortError") {
      throw new AIError("The AI took too long to answer. Please try again.", 504, "GROQ_TIMEOUT");
    }

    throw new AIError("Could not reach the AI service.", 502, "GROQ_NETWORK");
  } finally {
    clearTimeout(timer);
  }
};

/*
  chat({ messages, model?, temperature?, maxTokens?, json?, tools? })
  Returns the raw assistant message ({ content, tool_calls }).
*/
const chat = async ({
  messages,
  model,
  temperature = 0.3,
  maxTokens = 700,
  json = false,
  tools,
  toolChoice
}) => {
  const config = getConfig();

  if (!config.apiKey) {
    throw new AIError(
      "AI is not configured. Add GROQ_API_KEY to the backend .env file.",
      503,
      "AI_NOT_CONFIGURED"
    );
  }

  const build = (modelName) => {
    const reasoning = isReasoningModel(modelName);
    const body = {
      model: modelName,
      messages,
      temperature,
      // Reasoning models spend part of the budget on hidden thinking.
      max_tokens: reasoning ? maxTokens + 600 : maxTokens
    };

    if (/gpt-oss/i.test(modelName)) body.reasoning_effort = "low";

    if (json) body.response_format = { type: "json_object" };
    if (tools && tools.length) {
      body.tools = tools;
      body.tool_choice = toolChoice || "auto";
    }

    return body;
  };

  const primary = model || config.model;

  try {
    const data = await callGroq(build(primary), config.timeoutMs, config.apiKey);
    return { ...(data.choices?.[0]?.message || {}), model: primary };
  } catch (error) {
    const retryable =
      error.upstreamStatus === 429 ||
      error.upstreamStatus === 503 ||
      error.upstreamStatus === 404 ||
      error.upstreamStatus === 400 ||
      error.code === "GROQ_TIMEOUT";

    const modelProblem = (e) =>
      e.upstreamStatus === 404 || /does not exist|decommission|deprecat/i.test(e.message || "");

    const explain = (e) => {
      if (e.upstreamStatus === 429) {
        return new AIError(
          "The AI is very busy right now. Please try again in a moment.",
          429,
          "AI_RATE_LIMITED"
        );
      }
      if (modelProblem(e)) {
        return new AIError(
          "The AI model is not available. Set GROQ_MODEL in the backend .env to a current Groq model (for example openai/gpt-oss-120b) and restart.",
          502,
          "AI_MODEL_UNAVAILABLE"
        );
      }
      return e;
    };

    if (!retryable || primary === config.fallbackModel) throw explain(error);

    try {
      const data = await callGroq(
        build(config.fallbackModel),
        config.timeoutMs,
        config.apiKey
      );
      return { ...(data.choices?.[0]?.message || {}), model: config.fallbackModel };
    } catch (fallbackError) {
      throw explain(fallbackError instanceof AIError && modelProblem(error) ? error : fallbackError);
    }
  }
};

const parseJson = (text) => {
  const raw = String(text || "").trim();
  const cleaned = raw
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw error;
  }
};

const chatJSON = async (options) => {
  const message = await chat({ ...options, json: true });

  try {
    return { data: parseJson(message.content), model: message.model };
  } catch (error) {
    throw new AIError("The AI returned an unreadable answer. Please retry.", 502, "AI_BAD_JSON");
  }
};

module.exports = { chat, chatJSON, isConfigured, AIError, parseJson };