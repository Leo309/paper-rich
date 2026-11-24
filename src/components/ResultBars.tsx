import { en } from "@/copy/en";
import type { Shade } from "@/lib/colors";
import type { Currency } from "@/lib/engine/types";
import { formatMoney } from "@/lib/format";

export interface BarItem {
  id: string;
  label: string;
  value: number;
  shade: Shade;
}

const MAX_HEIGHT = 170;
const DEPTH = 12;

// Pseudo-3D bars built from three CSS faces (front, skewed top, skewed side).
// No WebGL, so it stays smooth in in-app browsers and the share-image renderer can draw it too.
function Bar({ item, height, currency }: { item: BarItem; height: number; currency: Currency }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
      <span className="tabular text-xs font-bold sm:text-sm">{formatMoney(item.value, currency, true)}</span>
      <div className="relative" style={{ width: 44, height, marginTop: DEPTH, marginRight: DEPTH }} aria-hidden="true">
        <div className="absolute inset-0" style={{ background: item.shade.main }} />
        <div
          className="absolute left-0 w-full origin-bottom-left -skew-x-45"
          style={{ top: -DEPTH, height: DEPTH, background: item.shade.top }}
        />
        <div
          className="absolute top-0 h-full origin-top-left -skew-y-45"
          style={{ left: "100%", width: DEPTH, background: item.shade.side }}
        />
      </div>
      <span className={`text-center text-xs leading-tight ${item.id === "user" ? "font-bold" : "text-muted"}`}>
        {item.label}
      </span>
    </div>
  );
}

export default function ResultBars({ items, currency }: { items: BarItem[]; currency: Currency }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <figure className="rounded-3xl bg-card/85 p-4 shadow-[0_8px_0_var(--color-line)] sm:p-5">
      <figcaption className="text-sm text-muted">{en.bars.title}</figcaption>
      <div className="mt-2 flex items-end justify-around gap-1" style={{ minHeight: MAX_HEIGHT + 70 }}>
        {items.map((item) => (
          <Bar key={item.id} item={item} height={Math.max(6, (item.value / max) * MAX_HEIGHT)} currency={currency} />
        ))}
      </div>
      <ul className="sr-only">
        {items.map((item) => (
          <li key={item.id}>
            {item.label}: {formatMoney(item.value, currency)}
          </li>
        ))}
      </ul>
    </figure>
  );
}
