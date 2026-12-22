// /sign-in: "Join the lab". An email left here goes on the access list (request_lab_access in the database), and the
// form gives way to one line that says so. There are no accounts and no email is sent yet: docs/placeholders.md.
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { requestAccess } from "../api/supabase";
import { SIGN_IN } from "../content/copy.app";
import { moveFocus } from "../lib/focus";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../app/app.css";
import "../styles/signin.css";

export function SignIn() {
  const id = useId();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"ready" | "sending" | "saved">("ready");
  const [problem, setProblem] = useState<"" | "invalid" | "failed">("");
  const sending = useRef(false); // at once, so two quick presses send one request
  const input = useRef<HTMLInputElement>(null);
  const saved = useRef<HTMLParagraphElement>(null);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setState("sending"); setProblem("");
    const answer = await requestAccess(email);
    sending.current = false;
    if (answer === "saved") return setState("saved");
    setState("ready"); setProblem(answer);
    if (answer === "invalid") input.current?.focus();
  };
  // The form has gone, and the keyboard's place with it: the line that replaced it takes over.
  useEffect(() => { if (state === "saved") moveFocus(saved.current); }, [state]);

  return (
    <>
      <TopBar />
      <main id="main" className="page">
        <div className="read signin">
          <h1 className="title">{SIGN_IN.title} <span className="signin-mark">{SIGN_IN.mark}</span></h1>
          <p className="lead signin-lead">{SIGN_IN.lead}</p>
          {state === "saved" ? <p className="signin-saved" ref={saved} tabIndex={-1}>{SIGN_IN.saved}</p> : (
            <form className="signin-form" onSubmit={send}>
              <label className="signin-label" htmlFor={id}>{SIGN_IN.email}</label>
              <input id={id} ref={input} className="field" type="email" name="email" autoComplete="email" required maxLength={254}
                value={email} onChange={(e) => setEmail(e.target.value)}
                aria-invalid={problem === "invalid" || undefined} aria-describedby={problem ? `${id}-problem` : undefined} />
              <button type="submit" className="btn signin-send" aria-disabled={state === "sending" || undefined}>
                {state === "sending" ? SIGN_IN.sending : SIGN_IN.send}
              </button>
              {problem && <p id={`${id}-problem`} className="problem signin-problem" role="alert">{SIGN_IN[problem]}</p>}
            </form>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
