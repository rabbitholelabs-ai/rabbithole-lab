# Rabbithole Slack workspace

The design is [`docs/superpowers/specs/2026-12-18-slack-workspace-design.md`](../../docs/superpowers/specs/2026-12-18-slack-workspace-design.md).

## What the script does

`workspace.json` lists every channel (topic, description, privacy, pinned post, canvas) and the four team groups. `apply.mjs` makes Slack match it and can be re-run at any time. It never deletes, renames or archives anything.

```sh
node ops/slack/apply.mjs --dry-run   # show what would change
node ops/slack/apply.mjs             # change it
```

The bot token comes from `SLACK_BOT_TOKEN` or `~/.config/rabbithole/slack-bot-token`. It is never committed and never pasted into Slack.

To add a channel, add it to `workspace.json` and re-run.

## The app

Create it once at https://api.slack.com/apps (Create New App, From a manifest) with `app-manifest.yaml`, install it to the workspace, and copy the Bot User OAuth Token from OAuth & Permissions.

## Status at the end of 2026-12-18

From a review the founder passed on. This file is setup instructions, not a reliable inventory of what is live; check Slack itself. Other details were not fully tested.

- **Published workflows (five in the directory):** Welcome, Bug report, Experiment request, Funding tracker, Friday wins. Experiment request sends approvals only to the founder; approvals to team leads are still planned.
- **Not in the directory, so not built or not published:** the GitHub-reaction issue workflow, Decision log, Incident, and the finance workflows (spend request, renewals).
- **Funding:** the rolling 14-day view and the Monday reminder are not built. The "Funding tracker: state" section below is accurate.
- **Settings:** at the last check, posting in `#announcements` was not restricted (on Pro it can only be restricted in `#general`). `@here` is limited to admins, as `@channel` and `@everyone` are.
- **What `apply.mjs` does and does not do:** it leaves privacy and archive mismatches alone and only warns. It leaves an existing canvas alone, so a changed canvas in `workspace.json` does not reach Slack. A dry run stops at "created" for a new channel and does not show the topic, pin or canvas steps that a real run would then do. It can update a pinned post the bot made.

## By hand, once

Slack only lets a person do these.

**Settings** (workspace name, then Tools & settings, then Workspace settings)

1. Authentication: require two-factor sign-in for everyone.
2. Permissions, Invitations: require admin approval.
3. Permissions, Messaging: only admins may use `@channel` and `@everyone`.
4. Permissions, Channel management: members may create public channels; only admins create private ones.
5. Manage apps, App Management Settings: require approval for apps.
6. `#announcements`, channel settings, Posting permissions: admins only, replies in threads allowed.
7. Customize, Emoji: add `:decision:` and `:github:`.

**Apps**

1. GitHub. In `#feed-ship`: `/github subscribe rohit661x/rabbithole-lab pulls commits:main releases deployments`.
2. Vercel. Connect the project and send deploy notifications to `#feed-ship`.
3. Google Drive, Google Calendar.
4. Claude.

**Workflows** (Workflow Builder; publish each, then add its link to the channel named)

1. **Welcome.** Starts when a person joins `#general`. Sends them a DM with the text of the pinned post in `#general`, plus: "Tell the founder which team you are on and you will be added to its group."
2. **Bug report.** Starts from a link in `#product-bugs`. Form: What happened (long text), Where (website, API, SDK, MCP, report), How to repeat it (long text), Severity (blocks a user, wrong but usable, cosmetic). Posts the answers to `#product-bugs`. A second workflow starts on a `:github:` reaction in `#product-bugs` and uses the GitHub step "Create an issue" in `rohit661x/rabbithole-lab`, with the message as the body and a link back. The GitHub step runs as the person who added the reaction, not as the founder, so each issue is opened under its reporter's own GitHub account. Each person connects their GitHub account to Slack once, the first time they use it; the repo is public, so they need no access to it beyond a GitHub account.
3. **Experiment request.** Starts from a link in `#core-experiments`. Form: The question (long text), Budget in dollars (number), Compute hours (number), What a result would change (long text). Posts the answers to `#core-experiments`, then sends the founder a message with an Approve button. On Approve, replies in the thread: "Approved by" and the founder's name. To decline, the founder replies in the thread.
4. **Decision log.** Starts on a `:decision:` reaction in any public channel. Posts to `#decisions`: who marked it, the message text, and the link to the message.
5. **Funding tracker.** In `#growth`, create a list named Funding tracker with fields: Funder, Track (Government, VC and angel, Crowdfunding), Stage (Researching, Drafting, Submitted, In review, Won, Lost), Owner, Deadline (date), Amount, Link. Save a view "Due in 14 days". A workflow from a link in `#growth` takes those fields in a form and adds a row. A second workflow, scheduled Mondays at 9:00, posts to `#growth`: "Funding deadlines in the next 14 days" with the link to that view.
6. **Friday wins.** Scheduled Fridays at 15:00. Posts to `#wins`: "What did we ship, sign or win this week? Reply in this thread. It becomes the investor update."

**Incidents** (added 2026-12-18)

1. **Incident.** A workflow from a link in `#incidents`. Form: What is happening (long text), Severity (SEV1, SEV2, SEV3), Who is affected (long text), Owner (person), Link to the alert or thread (text, optional). Posts the answers to `#incidents` and mentions the owner. Updates, the resolution and the postmortem go in that post's thread.

**Member setup** (added 2026-12-18)

The Start here canvas in `#general` is the checklist every member works through: Claude, ChatGPT, GitHub, Google, then profile and two-factor. Add its link to the Welcome workflow's DM. The founder sends the Claude and OpenAI organization invitations and shares the Drive folder; nothing here does that automatically.

**Finance** (added 2026-12-18; `#finance` is open to everyone at the founder's request)

1. **Spend request.** A workflow from a link in `#finance`. Form: The service (text), Monthly cost in dollars (number), Team (Product, Core engineering, Growth), Why (long text). Posts the answers to `#finance`, then sends the founder a message with an Approve button. On Approve, replies in the thread and adds a row to the spending sheet (Google Sheets step, "Add a row").
2. **Renewals.** Scheduled for the first Monday of each month at 9:00. Posts to `#finance`: "Renewing in the next 30 days" with the link to the spending sheet.
3. **Receipts.** `#finance`, channel settings, Integrations, "Send emails to this channel" gives the channel an email address. Forward the billing address to it.
4. **Usage alerts.** In OpenAI, Supabase, Vercel and the GPU provider, set a monthly budget and send its alert email to the address `#feed-alerts` gets the same way.

## Funding tracker: state on 2026-12-18

Recorded for the later storage and database design. Reported by the founder; not checked from this repo.

- The Funding tracker Slack list in `#growth` is the central application log, and it is filled by hand. Nothing detects applications automatically.
- Fields: Funder, Track, Stage, Owner, Deadline, Amount, Source message link (text), Submitted date (date), Application or program (text), Application details or link (text). The last four are optional.
- The published Funding tracker form (started from a link) fills all ten fields. It is featured and bookmarked in `#growth`, `#growth-crowdfunding`, `#growth-gov`, `#growth-vc`, `#growth-launch` and `#growth-materials`.
- The list is empty. No earlier applications were found in those channels to backfill.
- The list is invite-only, shared with `#growth`. The workflow has Can edit on it. Whether a person outside `#growth` can submit the form has not been tested.
- The list has a Download option. Its format has not been verified.
- Slack says creating and publishing workflows becomes a paid feature when the trial ends on 2027-01-16.
- `#growth-vc` and `#leads` are public, by the founder's choice.

Do not assume, when designing storage: automatic capture, access for people outside `#growth`, or a known export format.

## Planned changes

Intended, not done. Noted by the founder on 2026-12-18.

- **Next steps, listed by the founder on 2026-12-18. Order: 1, then 3, then 4. Check plan costs before adding paid workflows.**
  1. Funding deadlines and follow-ups: a weekly owner review in `#growth`. The tracker is manual; the rolling 14-day view and reminder are not built.
  2. Decision and bug handoff: capture context and source links in `#decisions`; create GitHub issues under each reactor's own account. Both need feasibility work.
  3. Incident intake: a manual form for severity, impact, owner and thread link; updates, resolution and postmortem tracked in `#feed-alerts`.
  4. Feedback triage: a form and list in `#product-feedback` with source, impact, owner, status and review date; link related bugs or decisions, do not duplicate them. (The feedback form was cut earlier on 2026-12-18; this brings it back with a list.)
  5. Launch readiness: a checklist in `#growth-launch` with owner, date, materials, release link, rollback plan and success metric.
  6. Join and leave checklist: assigned access and handoff tasks for an owner to review. It complements Welcome and grants or removes nothing automatically.
  7. Actionable alerts: route CI, deploy and cost alerts with an owner and a runbook; review the feed drafts first and remove duplicate noise.
- **Experiment request: more approvers.** Edit and republish the workflow so the approval message also goes to the product team lead and the core engineering team lead, as well as the founder. The workflow is now published and sends approvals only to the founder. Waits on the leads being named.

## Feeds that need code

Not built yet: CI failures to `#feed-alerts`; new accounts, new API keys and completed runs to `#feed-users`; a warning to `#feed-alerts` when a run reaches 80% of its cost cap.
