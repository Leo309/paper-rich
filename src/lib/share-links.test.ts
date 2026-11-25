import { describe, expect, it } from "vitest";
import { shareLinks, shareRoute } from "./share-links";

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

describe("shareRoute", () => {
  const phone = { phone: true, canShareFiles: true, canShareUrl: true };
  const computer = { phone: false, canShareFiles: true, canShareUrl: true };

  it("hands Instagram the image through the phone's share sheet, where Stories live", () => {
    expect(shareRoute("instagram", phone)).toBe("sheet-image");
  });

  it("saves the image for Instagram on a computer, since only the app can post Stories", () => {
    expect(shareRoute("instagram", computer)).toBe("save-image");
    expect(shareRoute("instagram", { ...phone, canShareFiles: false })).toBe("save-image");
  });

  it("opens Facebook from the phone's share sheet, because the web sharer fails in mobile browsers", () => {
    expect(shareRoute("facebook", phone)).toBe("sheet-link");
    expect(shareRoute("facebook", { ...phone, canShareUrl: false })).toBe("web-link");
  });

  it("keeps the web sharer for Facebook on a computer, where it works", () => {
    expect(shareRoute("facebook", computer)).toBe("web-link");
  });

  it("keeps web links for platforms whose links open the app on phones", () => {
    for (const p of ["x", "linkedin", "whatsapp", "reddit"] as const) {
      expect(shareRoute(p, phone)).toBe("web-link");
      expect(shareRoute(p, computer)).toBe("web-link");
    }
  });
});
