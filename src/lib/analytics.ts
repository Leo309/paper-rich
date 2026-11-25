// Thin wrapper around GA4's gtag. Only categorical data is sent — never amounts.
// Our URLs carry the amounts people type (the URL is the calculator's state), so the
// page location we report to GA is always stripped down to origin + path.
type EventName =
  | "calculator_submit"
  | "guess"
  | "result_view"
  | "share"
  | "share_landing_view"
  | "share_landing_cta"
  | "feedback_click";

type Params = Record<string, string | number | boolean>;

declare global {
  interface Window {
    gtag?: (command: "event" | "set" | "config", nameOrParams: string | Params, params?: Params) => void;
  }
}

export function pageLocationWithoutQuery(href: string): string {
  const url = new URL(href);
  return `${url.origin}${url.pathname}`;
}

/** The previous page's address without its query: a result page's query holds the amounts too. */
export function referrerWithoutQuery(referrer: string): string {
  return referrer.split(/[?#]/)[0];
}

export function track(name: EventName, params: Params = {}) {
  if (typeof window === "undefined") return;
  window.gtag?.("event", name, { ...params, page_location: pageLocationWithoutQuery(window.location.href) });
}

/** Manual page view (automatic ones are off because they would include the query string). */
export function trackPageView() {
  if (typeof window === "undefined" || !window.gtag) return;
  const page_location = pageLocationWithoutQuery(window.location.href);
  // `set` makes every later hit (including GA's own) use the stripped location too.
  // GA also reports the referrer. Opening e.g. Privacy in a new tab from a result page would
  // put that result's full address (amounts included) there, so strip it the same way.
  window.gtag("set", { page_location, page_referrer: referrerWithoutQuery(document.referrer ?? "") });
  window.gtag("event", "page_view", { page_location, page_title: document.title });
}
