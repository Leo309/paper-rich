import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Terms — ${siteConfig.name}`,
  description: `Terms of use for ${siteConfig.name}.`,
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms" updated="November 23, 2026">
      <p>
        These terms apply to {siteConfig.name} ({new URL(siteConfig.url).host}), operated by {siteConfig.legalName}.
        By using the site you agree to them.
      </p>

      <h2>Education and entertainment, not advice</h2>
      <p>
        {siteConfig.name} compares a past investment with inflation and with common alternatives using historical
        data. It is for education and entertainment only. It is not financial, investment, tax or legal advice, and it
        is not a recommendation to buy or sell anything. Past returns do not predict future returns. Talk to a
        qualified professional before making financial decisions.
      </p>

      <h2>How the numbers work</h2>
      <ul>
        <li>
          Results use historical index data from public sources (listed at the bottom of every page). Indexes are
          averages: your own home, fund or account will differ, and index figures ignore taxes and most fees unless
          you add them.
        </li>
        <li>
          We only know the value you started with and the value you end with, so the year-by-year path we draw for
          your investment is smoothed.
        </li>
        <li>
          Some sources use monthly averages, are published with a delay, or have gaps that we fill as described in our
          data notes. We work to keep the data accurate, but we can&apos;t guarantee it is complete, current or
          error-free.
        </li>
      </ul>

      <h2>Third-party data and trademarks</h2>
      <p>
        Index and data names (for example S&amp;P 500, S&amp;P/TSX Composite and S&amp;P CoreLogic Case-Shiller) belong
        to their owners. {siteConfig.name} is not affiliated with or endorsed by them.
      </p>

      <h2>No warranty and limited liability</h2>
      <p>
        The site is provided &quot;as is&quot;, without warranties of any kind. To the fullest extent the law allows,{" "}
        {siteConfig.legalName} is not liable for any loss or damage arising from your use of the site or reliance on
        its results.
      </p>

      <h2>Changes and contact</h2>
      <p>
        We may update these terms; the date at the top shows the latest version. Questions? Reach us through{" "}
        <a href={siteConfig.contactUrl}>{new URL(siteConfig.contactUrl).host}</a>.
      </p>
    </LegalPage>
  );
}
