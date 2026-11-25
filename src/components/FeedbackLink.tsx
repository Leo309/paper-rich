"use client";

import type { ReactNode } from "react";
import { siteConfig } from "@/config/site";
import { en } from "@/copy/en";
import { track } from "@/lib/analytics";
import { feedbackMailto } from "@/lib/feedback";

type Placement = "footer" | "result";

/** A mailto link to the site's inbox. Only the placement is sent to analytics, never the message. */
export function FeedbackLink({
  placement,
  href,
  children,
}: {
  placement: Placement;
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      onClick={() => track("feedback_click", { placement })}
      className="font-semibold underline underline-offset-4"
    >
      {children}
    </a>
  );
}

export function FooterContact() {
  return (
    <p>
      {en.footer.contact}{" "}
      <FeedbackLink placement="footer" href={feedbackMailto(siteConfig.contactEmail)}>
        {siteConfig.contactEmail}
      </FeedbackLink>
    </p>
  );
}

/**
 * Under a result. The prefilled body carries the page address (the URL is the state), so the
 * owner can reopen exactly what the person saw. Renders in the browser only, like SharePanel.
 */
export function ResultFeedback() {
  const href = feedbackMailto(siteConfig.contactEmail, {
    subject: en.feedback.subject,
    body: en.feedback.body(window.location.href),
  });
  return (
    <p className="text-center text-sm text-muted">
      {en.feedback.line}{" "}
      <FeedbackLink placement="result" href={href}>
        {en.feedback.cta}
      </FeedbackLink>
    </p>
  );
}
