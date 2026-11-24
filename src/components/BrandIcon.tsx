import { faFacebook } from "@fortawesome/free-brands-svg-icons/faFacebook";
import { faInstagram } from "@fortawesome/free-brands-svg-icons/faInstagram";
import { faLinkedin } from "@fortawesome/free-brands-svg-icons/faLinkedin";
import { faReddit } from "@fortawesome/free-brands-svg-icons/faReddit";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons/faWhatsapp";
import { faXTwitter } from "@fortawesome/free-brands-svg-icons/faXTwitter";

// Brand glyphs from Font Awesome Free (icons licensed CC BY 4.0, https://fontawesome.com/license/free).
// Imported one file per icon so only these six end up in the bundle.
const icons = {
  x: faXTwitter,
  facebook: faFacebook,
  instagram: faInstagram,
  linkedin: faLinkedin,
  whatsapp: faWhatsapp,
  reddit: faReddit,
} satisfies Record<string, typeof faXTwitter>;

export type BrandName = keyof typeof icons;

export default function BrandIcon({ name, className }: { name: BrandName; className?: string }) {
  const [width, height, , , path] = icons[name].icon;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} fill="currentColor" aria-hidden="true">
      <path d={Array.isArray(path) ? path.join(" ") : path} />
    </svg>
  );
}
