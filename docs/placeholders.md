# Placeholders

Parts of the website that are designed (UI and UX) but not built out or connected. Each one is marked in the code with
a comment pointing here. When a part is finished, remove its row and its comment.

| Part | Where it lives | What is missing | What replaces it |
|---|---|---|---|
| "Join the lab α" screen (alpha access) | `/sign-in`: `apps/web/src/routes/SignIn.tsx`, the "Request lab access" button in `ui/TopBar.tsx` and the footer link in `ui/Footer.tsx` | The form submits nothing: no request, nothing stored, no message. There are no accounts. | What the page already says: an emailed access link that creates the account on first use and signs in after, and the session it starts (authentication), with an alpha list behind it. |
| About page | `/about`: `apps/web/src/routes/About.tsx`, words in `content/copy.app.ts` (`ABOUT`) | Template text: the founder's definition and the product's sequence only. Nothing about the company, team, funding, dates or place. | The company's own About text. |
| Talk to us | `/talk`: `apps/web/src/routes/Talk.tsx`, and `CONTACT_EMAIL` in `apps/web/src/content/placeholders.ts` | `hello@rabbitholelabs.dev` is a placeholder address with no mailbox behind it. | A real mailbox; change `CONTACT_EMAIL` (the only place the address is written). |
| ChatGPT in the agents row | `apps/web/src/content/copy.home.ts` (`HOME.clients.apps`), linking `/connect#chatgpt` | The connect page says ChatGPT cannot connect yet: it needs OAuth sign-in, which Rabbithole does not offer. | OAuth sign-in for ChatGPT's connector, and its setup steps on `/connect`. |

`tests/web/placeholders.test.ts` checks that every placeholder route in `APP_PATHS` is listed here and that the
contact address is written only in `CONTACT_EMAIL`.
