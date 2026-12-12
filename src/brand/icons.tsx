import type { ReactNode } from "react";
import "./icons.css";

// Small line icons, drawn like the dig instruments in Home.tsx: 48-unit grid, 3-unit round strokes, exactly one carrot "glow" path each.
// Rules for drawing a new one are in docs/brand.md under Iconography.
const DRAWN = {
  idea: <><path d="M6 40h36M15 40a9 9 0 0 1 18 0" /><path className="glow" d="M24 5c1 6.500 3.500 9 10 10-6.500 1-9 3.500-10 10-1-6.500-3.500-9-10-10 6.500-1 9-3.500 10-10z" /></>,
  strike: <><path d="M24 8c1.300 9.500 6.500 14.700 16 16-9.500 1.300-14.700 6.500-16 16-1.300-9.500-6.500-14.700-16-16 9.500-1.300 14.700-6.500 16-16z" /><path className="glow" d="M8 40 40 8" /></>,
  survive: <><path d="M8 41h32M24 41V22M24 31c-8 0-12-4-12-11 7 0 12 4 12 11z" /><path className="glow" d="M24 24c0-8 4-13 13-13 0 8-4 13-13 13z" /></>,
  notebook: <><path d="M13 6h22a3 3 0 0 1 3 3v30a3 3 0 0 1-3 3H13zM8 14h9M8 24h9M8 34h9M23 15h9" /><path className="glow" d="M22 32c1.500-6 4-6 4.500-1 .300 2 1.800 2 2.500-.500.700-2.500 2.300-2.500 2.800 0 .300 1.200 1.200 1.300 2.200.500" /></>,
  pen: <><path d="M30 7l11 11-22 22-13 2 2-13zM25 12l11 11" /><path className="glow" d="M27 42h14" /></>,
  launch: <><path d="M24 39v5M18.500 38l-3 5.500M29.500 38l3 5.500" /><path className="glow" d="M24 4c5 6.500 8.500 14 8.500 21.500a8.500 8.500 0 0 1-17 0C15.500 18 19 10.500 24 4zM17.500 20H22M32.300 27h-4.500" /></>,
  compute: <><rect x="7" y="6" width="34" height="36" rx="3" /><path d="M7 18h34M7 30h34M25 12h9M25 24h9M25 36h9" /><path className="glow" d="M14 12h.010M14 24h.010M14 36h.010" /></>,
  queue: <><circle cx="24" cy="22" r="4.500" /><circle cx="38" cy="22" r="4.500" /><path d="M5 36h38" /><path className="glow" d="M14.500 22a4.500 4.500 0 1 1-9 0 4.500 4.500 0 0 1 9 0z" /></>,
  clock: <><circle cx="24" cy="24" r="17" /><path className="glow" d="M24 13v11l8 5" /></>,
  coin: <><circle cx="24" cy="24" r="17" /><path className="glow" d="M24 13v22M30 18h-7.500a3 3 0 0 0 0 6h3a3 3 0 0 1 0 6H18" /></>,
  search: <><circle cx="21" cy="21" r="13" /><path d="m31 31 11 11" /><path className="glow" d="M14 21a7 7 0 0 1 7-7" /></>,
  papers: <><path d="M8 12h26v30H8zM15 11V7h25v29h-5M14 28h14M14 35h8" /><path className="glow" d="M14 21h14" /></>,
  dataset: <><ellipse cx="24" cy="12" rx="16" ry="6" /><path d="M8 12v24c0 3.300 7.200 6 16 6s16-2.700 16-6V12" /><path className="glow" d="M8 24c0 3.300 7.200 6 16 6s16-2.700 16-6" /></>,
  key: <><circle cx="14" cy="24" r="9" /><path d="M23 24h20" /><path className="glow" d="M35 24v8M42 24v6" /></>,
  agent: <><path d="M9 41V27a15 15 0 0 1 30 0v14M4 41h40M24 12V6M18 7l-2.500-3M30 7l2.500-3M26 34h6" /><path className="glow" d="m18 25 5 4.500-5 4.500" /></>,
  hundred: <>{[10, 24, 38].flatMap((y) => [10, 24, 38].map((x) => (x === 38 && y === 10) ? null : <circle key={`${x}-${y}`} cx={x} cy={y} r="4" />))}<path className="glow" d="M42 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0z" /></>,
  privacy: <><path d="M10 41V26a14 14 0 0 1 28 0v15M4 41h40" /><path className="glow" d="M24 23a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM24 29v6" /></>,
  shield: <><path d="M24 5l15 5v12c0 10-6 17-15 21C15 39 9 32 9 22V10z" /><path className="glow" d="m17 23 5 5 9-10" /></>,
  repeat: <><path d="M8 22v-3a7 7 0 0 1 7-7h25M34 6l6 6-6 6" /><path className="glow" d="M40 26v3a7 7 0 0 1-7 7H8M14 42l-6-6 6-6" /></>,
  arrow: <><path d="M7 24h31" /><path className="glow" d="m27 11 13 13-13 13" /></>,
  external: <><path d="M20 10h-8a3 3 0 0 0-3 3v23a3 3 0 0 0 3 3h23a3 3 0 0 0 3-3v-8" /><path className="glow" d="M28 8h12v12M40 8 23 25" /></>,
  copy: <><rect x="7" y="15" width="26" height="26" rx="3" /><path className="glow" d="M15 10a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3" /></>,
  check: <><circle cx="24" cy="24" r="17" /><path className="glow" d="m16 24.500 5.500 5.500L32.500 18" /></>,
  plus: <><path d="M24 8v32" /><path className="glow" d="M8 24h32" /></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof DRAWN;
export const ICON_NAMES = Object.keys(DRAWN) as IconName[];

// Decorative by default. Give `title` only when the icon stands alone without a text label.
// `flat` draws the glow stroke in the text colour, for use on a carrot fill where a carrot stroke would vanish.
export function Icon({ name, title, flat, className }: { name: IconName; title?: string; flat?: boolean; className?: string }) {
  const cls = ["icon", flat && "flat", className].filter(Boolean).join(" ");
  return <svg viewBox="0 0 48 48" className={cls} data-icon={name} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>{DRAWN[name]}</svg>;
}
