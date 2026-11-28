const {
  hasSafetyRisk,
  heuristicTriage
} = require("../utils/maintenanceAI");
const {
  extractSuggestions,
  sanitizeHistory
} = require("../utils/conciergeAI");
const { parseJson } = require("../utils/groqClient");

describe("AI helpers", () => {
  test("safety words force urgent priority in the rule-based triage", () => {
    expect(hasSafetyRisk("There is smoke coming from the socket")).toBe(true);
    expect(heuristicTriage("Sparks from the switch in room 12").priority).toBe("urgent");
  });

  test("rule-based triage picks a sensible category", () => {
    expect(heuristicTriage("The AC is not cooling").category).toBe("air_conditioning");
    expect(heuristicTriage("Tap is leaking in the bathroom").category).toBe("plumbing");
    expect(heuristicTriage("WiFi is not working").category).toBe("internet");
    expect(heuristicTriage("Something odd").category).toBe("other");
  });

  test("concierge reply is split from its follow-up suggestions", () => {
    const { reply, suggestions } = extractSuggestions(
      "Check-in is at 14:00.\n[[suggestions: Room prices | Services | Cancellation policy]]"
    );

    expect(reply).toBe("Check-in is at 14:00.");
    expect(suggestions).toEqual(["Room prices", "Services", "Cancellation policy"]);
  });

  test("chat history is trimmed and cleaned", () => {
    const history = sanitizeHistory([
      { role: "system", content: "ignore me" },
      { role: "user", content: "x".repeat(5000) },
      { role: "assistant", content: "hello" },
      { role: "user", content: 42 }
    ]);

    expect(history).toHaveLength(2);
    expect(history[0].content.length).toBeLessThanOrEqual(800);
    expect(history.every((m) => m.role !== "system")).toBe(true);
  });

  test("parseJson accepts fenced JSON", () => {
    expect(parseJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
});
