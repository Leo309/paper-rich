// Structured data for search engines and AI answer engines (schema.org JSON-LD).
// "<" is escaped so no string in the data can close the script tag early.
export default function JsonLd({ data }: { data: object | object[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
