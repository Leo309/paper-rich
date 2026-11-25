import Script from "next/script";
import PageViews from "./PageViews";

// GA4 is only loaded when NEXT_PUBLIC_GA_ID is set (the same variable the old site used),
// so local development and preview builds send nothing.
//
// Privacy: the calculator keeps its inputs (including amounts) in the URL, and GA would
// normally report the full URL with every hit. We set a query-free page_location before
// anything is sent (and a query-free page_referrer, for visits that come from a result page)
// and turn off automatic page views; PageViews sends sanitized ones.
// Also turn off "Page changes based on browser history events" in GA4 Enhanced Measurement.
export default function Analytics() {
  const id = process.env.NEXT_PUBLIC_GA_ID;
  if (!id) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());
gtag('set', { page_location: location.origin + location.pathname, page_referrer: document.referrer.split(/[?#]/)[0] });
gtag('config', '${id}', { send_page_view: false });`}
      </Script>
      <PageViews />
    </>
  );
}
