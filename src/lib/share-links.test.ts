import { describe, expect, it } from "vitest";
import { shareLinks } from "./share-links";

const url = "https://paperrich.app/r?m=us&a=house&p=100&v=200";
const text = "My 2010 home: Rich-ish. Did yours actually make you rich?";
const links = shareLinks(url, text);

// Read back what each platform will receive, decoded, so the test checks meaning, not escaping style.
const param = (href: string, name: string) => new URL(href).searchParams.get(name);

describe("shareLinks", () => {
  it("prefills a post on X with the text and the link", () => {
    expect(new URL(links.x).origin).toBe("https://x.com");
    expect(param(links.x, "text")).toBe(text);
    expect(param(links.x, "url")).toBe(url);
  });

  it("gives Facebook and LinkedIn only the link (they build the preview from it)", () => {
    expect(param(links.facebook, "u")).toBe(url);
    expect(param(links.linkedin, "url")).toBe(url);
  });

  it("puts the link inside the WhatsApp message, since it takes one text field", () => {
    expect(param(links.whatsapp, "text")).toBe(`${text} ${url}`);
  });

  it("submits the link with a title to Reddit", () => {
    expect(param(links.reddit, "url")).toBe(url);
    expect(param(links.reddit, "title")).toBe(text);
  });

  it("keeps the share link's own query intact (it carries the result)", () => {
    // If the inner URL were not encoded, its "&a=house" would leak out as a separate parameter.
    expect(param(links.facebook, "a")).toBeNull();
    expect(new URL(param(links.facebook, "u") as string).searchParams.get("a")).toBe("house");
  });
});
