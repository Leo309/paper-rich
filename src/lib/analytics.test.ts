import { afterEach, describe, expect, it } from "vitest";
import { pageLocationWithoutQuery, referrerWithoutQuery, track, trackPageView } from "./analytics";

describe("pageLocationWithoutQuery", () => {
  it("drops the query string, which can contain the amounts people typed", () => {
    expect(pageLocationWithoutQuery("https://example.com/?m=us&p=400000&v=800000")).toBe("https://example.com/");
    expect(pageLocationWithoutQuery("https://example.com/r?p=100&v=200#top")).toBe("https://example.com/r");
  });
});

describe("referrerWithoutQuery", () => {
  it("drops the query of the previous page, which can be a result with amounts", () => {
    expect(referrerWithoutQuery("https://example.com/?m=us&p=400000&v=800000")).toBe("https://example.com/");
    expect(referrerWithoutQuery("https://www.google.com/")).toBe("https://www.google.com/");
    expect(referrerWithoutQuery("")).toBe("");
  });
});

describe("hits sent to GA", () => {
  const calls: unknown[][] = [];
  const g = globalThis as Record<string, unknown>;

  // Stand-in for the browser: gtag is the external boundary, so we record what reaches it.
  function fakeBrowser(href: string, referrer = "") {
    calls.length = 0;
    g.window = { location: { href }, gtag: (...args: unknown[]) => calls.push(args) };
    g.document = { title: "Paper Rich", referrer };
  }

  afterEach(() => {
    delete g.window;
    delete g.document;
  });

  it("custom events carry a query-free page location", () => {
    fakeBrowser("https://example.com/?m=us&p=400000&v=800000");
    track("share", { method: "copy" });
    expect(calls).toEqual([["event", "share", { method: "copy", page_location: "https://example.com/" }]]);
  });

  it("page views pin the query-free location for every later hit", () => {
    fakeBrowser("https://example.com/privacy", "https://example.com/?m=us&p=400000&v=800000");
    trackPageView();
    expect(calls).toEqual([
      ["set", { page_location: "https://example.com/privacy", page_referrer: "https://example.com/" }],
      ["event", "page_view", { page_location: "https://example.com/privacy", page_title: "Paper Rich" }],
    ]);
  });

  it("page views of a result page drop its own query too", () => {
    fakeBrowser("https://example.com/r?p=100&v=200");
    trackPageView();
    expect(calls).toEqual([
      ["set", { page_location: "https://example.com/r", page_referrer: "" }],
      ["event", "page_view", { page_location: "https://example.com/r", page_title: "Paper Rich" }],
    ]);
  });
});
