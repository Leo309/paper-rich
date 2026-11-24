import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Privacy — ${siteConfig.name}`,
  description: `How ${siteConfig.name} handles your data: what you type stays in your browser.`,
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="November 23, 2026">
      <p>
        {siteConfig.name} ({new URL(siteConfig.url).host}) is operated by {siteConfig.legalName} (&quot;we&quot;). The
        short version: we don&apos;t want your financial details, so we built the tool not to collect them.
      </p>

      <h2>What you type stays in your browser</h2>
      <ul>
        <li>The calculation runs in your browser. We have no accounts, no sign-up and no email list.</li>
        <li>We don&apos;t store the amounts, dates or costs you enter on our servers.</li>
        <li>
          Your inputs are kept in the page address (URL) so a refresh doesn&apos;t lose them. That address stays on
          your device unless you share it.
        </li>
      </ul>

      <h2>Share links and images</h2>
      <ul>
        <li>
          By default a share link hides your amounts: it rescales them so the price paid is 100. Percentages and
          results stay the same. Real amounts are only included if you turn on &quot;Show my amounts&quot;.
        </li>
        <li>
          Share images are drawn on our server from the link&apos;s parameters when someone opens them. We don&apos;t
          save them, though our hosting provider&apos;s content delivery network may cache an image by its address
          for a short time.
        </li>
      </ul>

      <h2>Analytics</h2>
      <p>
        We use Google Analytics 4 to understand how the site is used. We send only general, non-identifying events
        (for example: which market and kind of asset was checked, the result category, and whether a result was
        shared), and we remove the query string from every page address before it is sent, so your amounts never
        reach Google. Google Analytics uses cookies and processes data under{" "}
        <a href="https://policies.google.com/privacy">Google&apos;s privacy policy</a>. You can block it with your
        browser&apos;s tracking protection or the{" "}
        <a href="https://tools.google.com/dlpage/gaoptout">Google Analytics opt-out add-on</a>; the calculator works
        the same either way.
      </p>

      <h2>Hosting</h2>
      <p>
        The site is hosted on Vercel and its domain name system is run by Cloudflare. Like any web host, they process
        technical data such as IP addresses and request logs to deliver and protect the site.
      </p>

      <h2>Children</h2>
      <p>The site is not directed at children under 13, and we don&apos;t knowingly collect their information.</p>

      <h2>Changes and contact</h2>
      <p>
        If this policy changes, we&apos;ll update the date at the top. Questions? Reach us through{" "}
        <a href={siteConfig.contactUrl}>{new URL(siteConfig.contactUrl).host}</a>.
      </p>
    </LegalPage>
  );
}
