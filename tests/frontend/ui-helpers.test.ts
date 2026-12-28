import { describe, expect, it } from "vitest";
import {
  LANGUAGE_COPY,
  formatStartingPrice,
  getScoreBadgeClass,
  getToolBadge,
  stripMarkdownForSpeech,
} from "@/frontend/lib/ui-helpers";

describe("Frontend — UI Helpers", () => {
  it("formats starting prices cleanly in Lakhs and Crores", () => {
    expect(formatStartingPrice(62)).toBe("₹62L");
    expect(formatStartingPrice(78)).toBe("₹78L");
    expect(formatStartingPrice(155)).toBe("₹1.55 Cr");
  });

  it("returns readable labels and styles for agent tool badges", () => {
    expect(getToolBadge("book_site_visit").label).toBe("Site Visit Tool");
    expect(getToolBadge("save_lead").label).toBe("Lead Saved");
    expect(getToolBadge("handover_to_human").label).toBe("Human Handover");
    expect(getToolBadge("custom_tool").label).toBe("custom_tool");
  });

  it("maps lead scores to distinct badge classes", () => {
    expect(getScoreBadgeClass("hot")).toContain("rose");
    expect(getScoreBadgeClass("warm")).toContain("amber");
    expect(getScoreBadgeClass("cold")).toContain("slate");
  });

  it("strips markdown symbols before sending text to browser speechSynthesis", () => {
    expect(stripMarkdownForSpeech("  **Sunrise Meadow** starts at `₹78L`!  ")).toBe(
      "Sunrise Meadow starts at ₹78L!"
    );
  });

  it("provides localized welcome text and quick prompts for English, Telugu, and Hindi", () => {
    expect(LANGUAGE_COPY["en-IN"].quickPrompts).toHaveLength(4);
    expect(LANGUAGE_COPY["te-IN"].welcome).toContain("నమస్తే");
    expect(LANGUAGE_COPY["hi-IN"].welcome).toContain("नमस्ते");
  });
});
