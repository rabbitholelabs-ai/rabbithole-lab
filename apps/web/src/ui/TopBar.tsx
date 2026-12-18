// The bar at the top of every screen: the wordmark home, two quiet links and one primary button.
// Under 640px the two links live in the footer, and the bar keeps the wordmark and the button.
import { A, useRoute } from "../nav";
import { Wordmark } from "./Wordmark";
import "./ui.css";

const START = { label: "Start a dig", href: "/#goal" };

export function TopBar({ primary = START }: { primary?: { label: string; href: string } }) {
  const at = useRoute().name;
  const here = (...names: string[]) => (names.includes(at) ? "page" : undefined);
  return (
    <header className="topbar">
      <div className="topbar-in">
        <A className="topbar-home" href="/"><Wordmark /></A>
        <nav className="topbar-links" aria-label="Site">
          <A href="/reports" aria-current={here("reports", "report")}>Reports</A>
          <A href="/connect" aria-current={here("connect")}>Connect</A>
        </nav>
        <A className="btn topbar-primary" href={primary.href}>{primary.label}</A>
      </div>
    </header>
  );
}
