// The foot of every screen: one row of links and the alpha sentence.
import { AUTH_UI } from "../lib/flags";
import { A } from "../nav";
import "./ui.css";

export const ALPHA = "Rabbithole is in alpha. The lab reads titles and abstracts, not full papers, and AI review is not proof.";

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-in">
        <nav className="footer-links" aria-label="More">
          <A href="/reports">Reports</A>
          <A href="/connect">Connect</A>
          <A href="/digs">Your digs</A>
          {AUTH_UI && <A href="/sign-in">Sign in</A>}
          <a href="/api/openapi.json">API reference</a>
        </nav>
        <p className="footer-alpha">{ALPHA}</p>
      </div>
    </footer>
  );
}
