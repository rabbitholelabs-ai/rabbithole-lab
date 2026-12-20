// The foot of every screen: one row of links and the alpha sentence. On phones it also holds the bar's links.
import { A } from "../nav";
import "./ui.css";

export const ALPHA = "Rabbithole is in alpha.";

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-in">
        <nav className="footer-links" aria-label="More">
          <A href="/about">About</A>
          <A href="/library">Technical Library</A>
          <A href="/connect">Connect your agent</A>
          <A href="/digs">Your digs</A>
          <A href="/talk">Talk to us</A>
          <A href="/sign-in">Request lab access</A>
          <a href="/api/openapi.json">API reference</a>
        </nav>
        <p className="footer-alpha">{ALPHA}</p>
      </div>
    </footer>
  );
}
