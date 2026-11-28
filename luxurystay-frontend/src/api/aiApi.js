import api from "./axiosInstance";

const unwrap = (request) => request.then((response) => response.data);

// Groq can take a few seconds, so AI calls get a longer timeout than the default.
const AI_TIMEOUT = 45000;

export const aiApi = {
  status: () => unwrap(api.get("/ai/status")),

  chat: (messages, persona) =>
    unwrap(
      api.post(
        "/ai/chat",
        { messages: messages.map(({ role, content }) => ({ role, content })), persona },
        { timeout: AI_TIMEOUT }
      )
    ),

  triage: ({ description, room }) =>
    unwrap(
      api.post(
        "/ai/maintenance/triage",
        { description, ...(room ? { room } : {}) },
        { timeout: AI_TIMEOUT }
      )
    ),

  autoAssign: (id) => unwrap(api.post(`/ai/maintenance/${id}/auto-assign`, {})),

  insights: (days = 30) => unwrap(api.get("/ai/feedback/insights", { params: { days } })),

  summary: (days = 30, refresh = false) =>
    unwrap(
      api.get("/ai/feedback/summary", {
        params: { days, ...(refresh ? { refresh: "true" } : {}) },
        timeout: AI_TIMEOUT,
      })
    ),

  analyzePending: () =>
    unwrap(api.post("/ai/feedback/analyze-pending", {}, { timeout: 90000 })),

  analyzeOne: (id) =>
    unwrap(api.post(`/ai/feedback/${id}/analyze`, {}, { timeout: AI_TIMEOUT })),

  suggestReply: (id) =>
    unwrap(api.post(`/ai/feedback/${id}/suggest-reply`, {}, { timeout: AI_TIMEOUT })),
};

export default aiApi;
