import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { disableInMemoryStore, enableInMemoryStore, listVisits } from "@/backend/db";
import { scoreLead } from "@/backend/rules";
import { executeBookSiteVisit } from "@/backend/tools";

describe("Backend — Site Visit Rules & Lead Scoring", () => {
  beforeEach(() => {
    enableInMemoryStore();
  });

  afterEach(() => {
    disableInMemoryStore();
  });

  it("refuses site visits outside 10:00 AM–6:00 PM IST or on Sundays", async () => {
    const tooEarly = await executeBookSiteVisit(
      {
        name: "Ramesh Rao",
        phone: "+919876543210",
        project: "Sunrise Meadow",
        date: "2026-12-30",
        time: "09:30",
      },
      { sessionId: "s_hours" }
    );
    expect(tooEarly.ok).toBe(false);
    expect(tooEarly.summary).toMatch(/10:00 AM and 6:00 PM IST/i);

    const tooLate = await executeBookSiteVisit(
      {
        name: "Ramesh Rao",
        phone: "+919876543210",
        project: "Sunrise Meadow",
        date: "2026-12-30",
        time: "6:30 PM",
      },
      { sessionId: "s_hours" }
    );
    expect(tooLate.ok).toBe(false);
    expect(tooLate.summary).toMatch(/10:00 AM and 6:00 PM IST/i);

    const sunday = await executeBookSiteVisit(
      {
        name: "Ramesh Rao",
        phone: "+919876543210",
        project: "Sunrise Meadow",
        date: "2026-12-27",
        time: "11:00",
      },
      { sessionId: "s_hours" }
    );
    expect(sunday.ok).toBe(false);
    expect(sunday.summary).toMatch(/closed on Sundays/i);

    expect(await listVisits()).toHaveLength(0);
  });

  it("refuses double booking the same project at the same date and time", async () => {
    const first = await executeBookSiteVisit(
      {
        name: "Ananya Reddy",
        phone: "+919900112233",
        project: "Sunrise Heights",
        date: "2026-12-30",
        time: "14:00",
      },
      { sessionId: "s_1" }
    );
    expect(first.ok).toBe(true);

    const duplicate = await executeBookSiteVisit(
      {
        name: "Karthik Nair",
        phone: "+919900112244",
        project: "heights",
        date: "2026-12-30",
        time: "2:00 PM",
      },
      { sessionId: "s_2" }
    );
    expect(duplicate.ok).toBe(false);
    expect(duplicate.summary).toMatch(/already has a site visit/i);

    const differentProject = await executeBookSiteVisit(
      {
        name: "Karthik Nair",
        phone: "+919900112244",
        project: "Sunrise Gardens",
        date: "2026-12-30",
        time: "14:00",
      },
      { sessionId: "s_2" }
    );
    expect(differentProject.ok).toBe(true);

    expect(await listVisits()).toHaveLength(2);
  });

  it("scores leads accurately as hot, warm, or cold", () => {
    expect(
      scoreLead({
        budget: "₹1.2 Cr",
        preferredLocation: "Kondapur",
        buyingTimeline: "Within 2 months",
      }).score
    ).toBe("hot");

    expect(
      scoreLead({
        budget: "85 Lakh",
        preferredLocation: "Tellapur",
        buyingTimeline: "3-6 months",
      }).score
    ).toBe("warm");

    expect(
      scoreLead({
        budget: "35 Lakh",
        preferredLocation: "Kompally",
        buyingTimeline: "1 month",
      }).score
    ).toBe("cold");

    expect(
      scoreLead({
        budget: "1 Cr",
        preferredLocation: "Tellapur",
        buyingTimeline: "Next year, just exploring",
      }).score
    ).toBe("cold");
  });
});
