# Rabbithole Slack workspace: design

Date: 2026-12-18. Status: approved by the founder on 2026-12-18 with two automations cut. Plan: Pro. Documents: Google Drive.

## Intent

Rabbithole is going from one founder and a repo to three teams: product, core engineering and growth. Slack is where those teams talk, where the company's machines report in, and where routine requests (a bug, a funding application, an experiment that needs a budget) get a fixed shape instead of a loose message.

## Goals

- Each team has an obvious home, and each kind of work has one obvious channel.
- Everything the company already runs (GitHub, the Vercel deploys, CI, Supabase, the website's sign-ups) reports into Slack without anyone copying it there.
- The three funding tracks (government, VC and angel, crowdfunding) each have a channel, one shared tracker and one shared library of source material.
- A new person can join and be useful on day one from what Slack shows them.
- The structure is created by a script from one file, so it can be re-run, reviewed and changed like code.

## Non-goals

- Slack is not the record. Decisions go in the repo (`docs/adr/`), files go in the shared drive, tasks go in the issue tracker. Slack links to them.
- No per-person channel assignments yet. The founder has not said who does what; teams are groups, and people are added to groups later.
- No customer-facing community. That is a separate workspace or a Discord, decided later.

## Anti-goals

- Secrets in Slack. No API keys, tokens, passwords or `.env` contents in any channel or DM. Only the founder deploys, migrates and holds secrets, as today.
- Fifty channels for eight people. A channel is added when a topic crowds its parent, not before.
- Bot noise in channels people talk in. Machines post only in `feed-` channels.

## Constraints

- The workspace has to be created by the founder at slack.com; it cannot be created through an API.
- Checked on slack.com on 2026-12-18: the Free plan keeps 90 days of history, allows 10 app integrations, one-to-one huddles only, canvases only inside channels and DMs, and no guests. Workflow Builder, lists, user groups and guests need a paid plan. Pro is $8.75 per person per month paid monthly, or $7.25 paid annually. Business+ is $18, or $15 annually.
- Investor terms and names are sensitive; most other work is not.

## Approaches

1. **Set it up by hand from a checklist.** No code, but about two hours of clicking, easy to get inconsistent, and nothing records what the structure is supposed to be.
2. **One file describes the workspace and a script applies it** (chosen). A small Slack app owned by Rabbithole creates the channels, topics, descriptions, pinned welcome posts and team groups from `ops/slack/workspace.json`. Apps and workflows that Slack only lets a person install are done by hand from a short checklist. Re-running the script changes only what differs.
3. **Through a Slack connector in Claude.** Connectors can read and post but cannot create channels or change settings, so this covers a fraction of the work.

The founder handed over the how, so this is Claude's pick: approach 2, for repeatability and because the same app then carries the custom feeds.

## Plan (Claude's call, the founder's to confirm)

Pro, paid monthly, for members who work in Slack daily. "Full potential" as asked (automations, lists, groups, guests, group huddles, unlimited apps and history) is not available on Free. At eight people that is about $70 a month. Business+ adds single sign-on and exports, which a company this size does not need yet.

## Channels

Public unless marked. Prefixes sort the sidebar by team.

| Channel | For |
| --- | --- |
| `#announcements` | Company news. Only the founder and team leads post; everyone replies in threads |
| `#general` | Anything that concerns everyone |
| `#wins` | Shipped work, users, money in, press |
| `#decisions` | A copy of every message marked as a decision, with a link back |
| `#random` | Not work |
| `#leads` (public since 2026-12-18) | The founder and team leads: hiring, money, people |
| `#product` | Product team home: website, API, SDK, MCP, reports |
| `#product-design` | Design work and reviews, against `docs/brand.md` |
| `#product-bugs` | One post per bug, from the bug form |
| `#product-feedback` | What users say, from the feedback form and the website |
| `#core` | Core engineering home: the agents' recursive environment |
| `#core-experiments` | One thread per experiment: request, budget, approval, result |
| `#core-infra` | Compute, hardware, environments, cost |
| `#growth` | Growth team home |
| `#growth-launch` | Launch users, content, the film, social |
| `#growth-gov` | Government funding and grants |
| `#growth-vc` | VC and angel investing. Made public by the founder on 2026-12-18 |
| `#growth-crowdfunding` | The crowdfunding campaign |
| `#growth-materials` | The index of source material every application draws on |
| `#feed-ship` | GitHub pushes and pull requests, Vercel deploys |
| `#feed-alerts` | CI failures, Supabase errors, run-cost warnings |
| `#feed-users` | New accounts, new API keys, completed runs |

Outside people (the film editor, advisors) join as single-channel guests in `#ext-<name>`; Pro allows five per paid member at no cost. Investors or partners with their own Slack connect through a shared channel.

`#growth-materials` holds a pinned canvas that lists each source document (deck, one-pager, film, bios, financials, proposal drafts) with its link and owner. The files themselves live in one shared drive folder, not in Slack, so they are not lost to history limits and have one current version.

## Groups and roles

- Groups: `@product-team`, `@core-team`, `@growth-team`, `@team-leads`. A group cannot share a name with a channel, so they are not `@product` and so on. Mentioning one notifies that team.
- Owner: the founder. Admins: one lead per team, once named.
- Settings: two-factor sign-in required; invitations need admin approval; apps need admin approval; only admins may use `@channel` and `@everyone`; members may create public channels but must use a team prefix.

## Apps

GitHub (to `#feed-ship`, and for making issues from messages), Vercel (`#feed-ship`), Google Drive, Google Calendar, Claude (questions about the codebase in a thread), and the Rabbithole app described below.

## Automations

Built in Workflow Builder unless noted.

1. **Welcome.** Joining `#general` sends a DM: what Rabbithole is, the site, the repo, how to propose a change, the no-secrets rule, which channels to join for each team.
2. **Bug report.** A form in `#product-bugs` (what happened, where, how to repeat it, severity) posts a formatted message. A `:github:` reaction on it opens a GitHub issue.
3. **Experiment request.** A form in `#core-experiments`: the question, the budget, the compute hours. The founder gets an Approve button; approval posts in the thread, and a decline is a reply in the thread (two-way buttons need Business+). This mirrors the product's own rule that a test runs only after a budget is approved.
4. **Decision log.** A `:decision:` reaction copies the message to `#decisions`. The founder records the lasting ones in `docs/adr/`.
5. **Funding tracker.** A Slack list in `#growth` with one row per application: funder, track (government, VC and angel, crowdfunding), stage, owner, deadline, amount, link. A form adds a row. Every Monday a post in `#growth` links the list's "due in 14 days" view.
6. **Friday wins.** A Friday prompt in `#wins`; the thread becomes the raw material for the investor update.

The founder cut the user feedback form and the twice-weekly check-in on 2026-12-18. `#product-feedback` stays as a plain channel.

Feeds that need code, carried by the Rabbithole app:

- CI failures on `main` post to `#feed-alerts` (a step in `.github/workflows/ci.yml`).
- New accounts, new API keys and completed runs post to `#feed-users` (a Supabase database webhook to a small Edge Function). No email addresses or key values are posted, only counts and workspace ids.
- A run that reaches 80% of its cost cap posts to `#feed-alerts`.

## What gets built

- `ops/slack/app-manifest.yaml`: the Rabbithole Slack app (bot scopes for channels, pins, posting, groups and incoming webhooks).
- `ops/slack/workspace.json`: every channel, its topic, description, privacy and pinned post; the groups.
- `ops/slack/apply.mjs`: reads the file and makes the workspace match. Safe to re-run. Reads the bot token from the environment; the token is never committed.
- `ops/slack/README.md`: the hand steps, in order: plan, settings, apps, the six workflows with each form's fields and wording.
- The CI step and the Supabase webhook function above.

## Order of work

1. The founder creates the workspace, picks the plan, creates the app from the manifest and puts its token in the local environment.
2. The script creates channels, groups, topics and pinned posts.
3. Settings and apps, by hand from the checklist.
4. The feeds.
5. The six workflows.
6. Invitations: team leads first, then everyone else a day later.

## Left to the builder

Exact wording of pinned posts and form fields; emoji names; whether the cost warning reads from the run events table or from the worker.

## Still open

- Roughly how many people, and who the team leads are, when the founder is ready to say.
