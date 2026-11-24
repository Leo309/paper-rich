// Thin wrapper around GA4's gtag. Only categorical data is sent — never amounts —
// so the funnel can be measured without collecting anything personal.
type EventName =
  | "calculator_submit"
  | "guess"
  | "result_view"
  | "share"
  | "share_landing_view"
  | "share_landing_cta";

type Params = Record<string, string | number | boolean>;

declare global {
  interface Window {
    gtag?: (command: "event", name: string, params?: Params) => void;
  }
}

export function track(name: EventName, params: Params = {}) {
  if (typeof window === "undefined") return;
  window.gtag?.("event", name, params);
}
