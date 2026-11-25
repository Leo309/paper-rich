import { describe, expect, it } from "vitest";
import { feedbackMailto } from "./feedback";

describe("feedbackMailto", () => {
  it("addresses the site's inbox", () => {
    expect(feedbackMailto("hi@paperrich.app")).toBe("mailto:hi@paperrich.app");
  });

  it("prefills the subject and body, with spaces as %20 so mail apps don't show '+'", () => {
    const href = feedbackMailto("hi@paperrich.app", { subject: "Your math is wrong", body: "Line one\nhttps://paperrich.app/?m=us&a=house" });
    expect(href).toBe(
      "mailto:hi@paperrich.app?subject=Your%20math%20is%20wrong&body=Line%20one%0Ahttps%3A%2F%2Fpaperrich.app%2F%3Fm%3Dus%26a%3Dhouse",
    );
    expect(href).not.toContain("+");
  });

  it("leaves out fields that are not given", () => {
    expect(feedbackMailto("hi@paperrich.app", { subject: "Hi" })).toBe("mailto:hi@paperrich.app?subject=Hi");
  });
});
