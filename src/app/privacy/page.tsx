import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Privacy — ${siteConfig.name}`,
  description: `How ${siteConfig.name} handles your data: no accounts, and we don't store what you type.`,
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="November 25, 2026">
      <p>
        {siteConfig.name} ({new URL(siteConfig.url).host}) is operated by {siteConfig.legalName} (&quot;we&quot;). The
        short version: we don&apos;t want your financial details, so we built the tool not to collect them.
      </p>

      <h2>What happens to what you type</h2>
      <ul>
        <li>The calculation runs in your browser. We have no accounts, no sign-up and no email list.</li>
        <li>
          Your inputs are kept in the page address (URL) so a refresh doesn&apos;t lose them. Like any web address,
          it is sent to our server when the page loads, and when a share image or share page is drawn from it.
        </li>
        <li>
          We use that address only to answer the request. We don&apos;t save it in a database or tie it to you. Our
          hosting provider may keep standard request logs, which include addresses, for a short time to run and
          protect the site.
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

      <h2>If you email us</h2>
      <p>
        Writing to{" "}
        <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a> is the one way we receive anything
        personal: your email address and whatever you put in the message (the feedback link under a result adds that
        result&apos;s page address, amounts included, and you can delete it before sending). We use it only to read
        and answer you, and we never add you to a list.
      </p>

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
        The site is hosted on Cloudflare, which also runs its domain name system. Like any web host, Cloudflare
        processes technical data such as IP addresses and request logs to deliver and protect the site.
      </p>

      <h2>Children</h2>
      <p>The site is not directed at children under 13, and we don&apos;t knowingly collect their information.</p>

      <h2>Changes and contact</h2>
      <p>
        If this policy changes, we&apos;ll update the date at the top. Questions? Email{" "}
        <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a>. We read everything, even the
        angry ones.
      </p>
    </LegalPage>
  );
}
