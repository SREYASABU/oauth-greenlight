# OAuth Greenlight

Type an app name or website and get a guide to creating its OAuth app and getting it approved: how hard it is, how long it takes (approval wait included), what you need, and which steps an agent can do for you.

- **Live site:** https://oauth-greenlight-nine.vercel.app (try the live agent with any app name)
- **What we checked:** https://oauth-greenlight-nine.vercel.app/audit, plus [docs/HARDENING.md](docs/HARDENING.md)
- **Proposal (the problem the brief doesn't name):** [docs/PROPOSAL.md](docs/PROPOSAL.md)

## What it does

- **A library of four guides**, picked to differ:
  - GitHub: no review at all.
  - Slack: an optional Marketplace review of up to 10 weeks.
  - Gmail: restricted scopes mean verification plus a yearly security assessment by an outside assessor, who may charge for it.
  - LinkedIn: Sign In is open to everyone, but the Community Management and Advertising APIs need vetting and a further review.
- **A live agent.** Type any app name or website. It shows each step as it works and, in 15 seconds to 2 minutes, saves a guide at its own shareable link (`/g/<slug>`).
- **Every guide shows:**
  - a verdict: difficulty (a range from Easy to Very hard), hands-on time, and approval wait, shown separately
  - requirements and nuances
  - each step marked **agent**, **you** or **waiting on the provider**, with the reason a person has to take over
  - a Start-by planner
  - a brief you can copy to your own agent
  - a ready-to-send email asking the provider about anything still open
- **Every claim has a label:**
  - **Tested:** we did it in the real console, or probed the provider's live OAuth endpoints.
  - **Sourced:** quoted from an official or third-party page. Code checked that the quote is really on the page.
  - **Uncertain:** nothing we found supports it yet.

## Scope and key decisions

**Scope: one question, "an hour or weeks?"** A developer can't tell up front whether setup takes an hour or weeks, so every guide leads with hands-on time and approval wait, shown separately, plus who is waiting on whom. Left out on purpose: submitting apps for review, and click-by-click screenshots (they go stale fastest).

- **A fixed five-step agent, not open-ended browsing.** Identify (AI) → gather (code: search, read pages, probe the OAuth address) → fill gaps (code) → write (AI) → check (code). It finishes in under two minutes on free tiers, and every run can be explained step by step.
- **The AI writes, code checks.** In testing, the AI turned DocuSign's "48 hours" into "48 business days". So code now labels each claim from what it cites, and deletes any wait, cost or user limit whose number and unit aren't in the cited text.
- **Difficulty is a range.** For Gmail, sign-in is easy but reading email needs verification and a security assessment, so one number would mislead one of those two developers.
- **Library guides go through the same checks** as live ones, so they double as an answer key to measure the live agent against.
- **Thin evidence gives a thin guide, not a refusal.** It says what it couldn't find and drafts an email to the provider asking those questions.
- **Fast models first.** On free tiers the bigger Gemini model finished only 3 of 18 writing attempts, so the agent moves to faster, smaller models early. The trade-off is thinner live guides (see limits).

More detail in [docs/DECISIONS.md](docs/DECISIONS.md).

## What we checked

- **Hand tests in real consoles (2026-12-07):**
  - GitHub: full setup. It found two labels our guide had wrong ("authorization callback URL" is now "Redirect URIs", and the button says "New OAuth app"). Both are fixed, and 9 GitHub claims are now Tested.
  - Google: partial. We created a project, enabled the Gmail API and opened the branding form.
  - Slack: not tried, because the tester had no personal Slack workspace.
  - No client secret was ever generated, and the test apps were deleted.
- **Live agent vs library:** all four library apps compared side by side.
- **Ten tricky inputs:** a misspelling, a URL, an app with API keys but no OAuth, an obscure app, an ambiguous word, and "banana bread recipe". See [docs/HARDENING.md](docs/HARDENING.md).
- **Automated tests:** 74 tests (`npm test`).

## Known limits

- **Free-tier models.** Gemini Flash rarely finished in time, so most live guides are written by Flash-Lite. They are thinner, with 9–20 claims against 18–38 in the library.
- **Over-cautious on reviews.** The live agent marked optional reviews as required for Slack and Gmail. It also misses nuances that sit outside a provider's main setup pages.
- **Old pages.** Search sometimes returns outdated pages (e.g. Xero's 2019–2021 blog posts).
- **Ambiguous names.** The agent rarely stops to ask which app you meant.
- **Hand tests.** Slack and LinkedIn were not hand-tested, and Google only partly.
- **Capacity.** One live run at a time, with daily caps (60 runs, 15 per visitor) to protect the free quotas.

## Getting to 100 apps

1. **Generate drafts.** Batch-run the agent over Composio's toolkit list (`npm run generate -- "<app>" --save`). Free tiers allow about 60 runs a day; a paid model key removes that limit and gives deeper guides.
2. **Curate the most-used apps.** A person turns the top 20 by usage into library drafts with exact quotes, and `npm run fetch-sources` checks every quote against the live page.
3. **Catch stale guides.** Re-run `fetch-sources` weekly. A quote that has disappeared flags its guide as possibly out of date.
4. **Repeat hand tests.** Hand-test the top 10 every quarter. Console wording changes fastest, as GitHub's just did.

## Run it locally

Needs Node 22.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Then put your own free keys in `.env.local`:

- `GOOGLE_GENERATIVE_AI_API_KEY` from aistudio.google.com/apikey
- `TAVILY_API_KEY` from app.tavily.com

```bash
npm run dev
```

Without Upstash Redis keys, guides are saved to the local `.data/` folder.

Other commands:

- `npm test`, `npm run typecheck`, `npm run build`
- `npm run generate -- "Shopify" --save`: run the live agent from the terminal
- `npm run fetch-sources` then `npm run build-library`: re-check library quotes and rebuild the four guides

## Where things are

- `src/lib/pipeline/`: the live agent's five steps
- `src/lib/llm/`: the model chain and prompts
- `src/lib/evidence/`: quote and number checks
- `src/lib/scoring/`: difficulty, time and who-does-what tables
- `src/data/drafts/`: the hand-written library guides with their quotes and hand-test notes
- `src/data/audit.json`: hand tests, claim checks, comparisons, what we learned
- `scripts/`: command-line tools
- `tests/`: tests

## Time spent

_TODO: fill in real hours._
