// /sign-in: the screen that asks for alpha access, designed ahead of accounts (a placeholder until authentication exists: docs/placeholders.md).
// One email field and one button. Sending the form does nothing yet: no request, nothing stored, no message.
import { type FormEvent, useId } from "react";
import { SIGN_IN } from "../content/copy.app";
import { A } from "../nav";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../styles/signin.css";

export function SignIn() {
  const email = useId();
  const send = (e: FormEvent<HTMLFormElement>) => e.preventDefault();
  return (
    <>
      <TopBar />
      <main id="main" className="page">
        <div className="read signin">
          <h1 className="title">{SIGN_IN.title} <span className="signin-mark">{SIGN_IN.mark}</span></h1>
          <p className="lead signin-lead">{SIGN_IN.lead}</p>
          <form className="signin-form" onSubmit={send}>
            <label className="signin-label" htmlFor={email}>{SIGN_IN.email}</label>
            <input id={email} className="field" type="email" name="email" autoComplete="email" required />
            <button type="submit" className="btn signin-send">{SIGN_IN.send}</button>
          </form>
          <p className="signin-new">{SIGN_IN.newHere}</p>
          <A className="link signin-guest" href="/#goal">{SIGN_IN.guest}</A>
        </div>
      </main>
      <Footer />
    </>
  );
}
