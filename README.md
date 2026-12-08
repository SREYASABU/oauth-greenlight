# OAuth Greenlight

Type an app name or website. Get a guide to setting up its OAuth app and getting it approved.

## Links

| What | Link |
| --- | --- |
| Live site (try the live agent with any app name) | https://oauth-greenlight-nine.vercel.app |
| What I checked, fixed and couldn't verify | https://oauth-greenlight-nine.vercel.app/audit |
| My proposal: a problem the brief doesn't mention | [docs/PROPOSAL.md](docs/PROPOSAL.md) |

## The problem

- A developer wants to connect an app to Composio quickly.
- To do that, they first have to create an OAuth app with the provider (GitHub, Google, Slack...).
- Before they start, they can't tell if this will take **an hour or weeks**.
- Why: some providers approve you right away. Others need a review that can take weeks.

## My scope

**I focused on one question: "an hour or weeks?"**

- Every guide starts with that answer: hands-on time and approval wait, shown separately.
- Every step says who does it: **agent**, **you**, or **waiting on the provider**.

**Left out on purpose:**

- Submitting apps for review on the developer's behalf.
- Click-by-click screenshots. They go out of date the fastest.

## What it does

### 1. A library of 4 guides

I picked 4 apps that are hard in different ways:

| App | Review needed? |
| --- | --- |
| GitHub | No review at all |
| Slack | Optional Marketplace review, up to 10 weeks |
| Gmail | Restricted scopes need Google verification, plus a yearly security assessment by an outside assessor (they may charge for it) |
| LinkedIn | Sign In is open to everyone. The Community Management and Advertising APIs need vetting and another review |

### 2. A live agent for any other app

1. Type any app name or website.
2. Watch each step as it works.
3. In 15 seconds to 2 minutes, it saves the guide at its own link (`/g/<slug>`) that you can share.

### 3. What every guide shows

- **Verdict:** difficulty (a range from Easy to Very hard), hands-on time, and approval wait.
- **What you need** before you start, and the gotchas.
- **Steps**, each marked agent, you or waiting on the provider, with the reason a person has to step in.
- **Start-by planner:** put in your user numbers and it gives the date to apply for your own OAuth app. That way approval lands before you pass the monthly allowance of Composio's shared app, and fewer users have to reconnect when you switch.
- **Agent brief:** text you can copy into your own agent.
- **Email to the provider:** ready to send, asking about anything still unclear.

### 4. Every claim has a label

| Label | What it means |
| --- | --- |
| **Tested** | I did it in the real console, or checked the provider's live OAuth endpoints |
| **Sourced** | Quoted from an official or third-party page. Code checks the quote is really on the page |
| **Uncertain** | Nothing I found backs it up yet |

## Key decisions

Each one comes from something I saw while building or testing.

### 1. The AI writes, code checks

- **What I saw:** in testing, the AI turned DocuSign's "48 hours" into "48 business days".
- **What I decided:** the AI never grades its own work. Code labels each claim from what it cites, and deletes any wait, cost or user limit whose number and unit aren't in the cited text.

### 2. Difficulty is a range, not one number

- **What I saw:** for Gmail, sign-in is easy, but reading email needs verification and a security assessment.
- **What I decided:** show a range. One number would mislead one of those two developers.

### 3. Fast models first

- **What I saw:** on the free tier, the bigger Gemini model finished only 3 of 18 writing attempts.
- **What I decided:** switch to faster, smaller models early.
- **Trade-off:** live guides are thinner (see Known limits).

### 4. Five fixed steps, not free browsing

- **Why:** a run has to finish in under 2 minutes on free tiers, and I want every run to be explainable.
- **What I decided:** the same 5 steps every time:
  1. Identify the app (AI)
  2. Gather sources: search, read pages, check the OAuth address (code)
  3. Fill gaps (code)
  4. Write the guide (AI)
  5. Check the guide (code)

### 5. Library guides go through the same checks

- **Why:** then they work as an answer key to measure the live agent against.

### 6. Not enough info gives a thin guide, not a refusal

- The guide says what it couldn't find.
- It drafts an email to the provider asking exactly those questions.

More detail: [docs/DECISIONS.md](docs/DECISIONS.md)

## What I checked

### How I checked

| Check | What I did |
| --- | --- |
| Hand tests (7 Dec 2026) | GitHub: full setup. Google: partial. Slack: not tried |
| Live agent vs library | Ran the live agent on all 4 library apps and compared side by side |
| Tricky inputs | 10 inputs: a misspelling, a URL, an app with API keys but no OAuth, an obscure app, an ambiguous word, and "banana bread recipe" ([docs/HARDENING.md](docs/HARDENING.md)) |
| Automated tests | 74 tests (`npm test`) |

For safety, I never generated a client secret, and I deleted the test apps.

### What I fixed

- **GitHub labels were out of date** (found in the hand test):
  - "Authorization callback URL" is now "Redirect URIs".
  - The button now says "New OAuth app".
  - I fixed both. 9 GitHub claims are now Tested.
- **The agent got LinkedIn's provider wrong** (found comparing with the library):
  - It named Microsoft, because LinkedIn's docs are on learn.microsoft.com, and it missed every review.
  - I fixed the identify step. It now separates the company that issues the app from the site that hosts its docs.

### What I learned

- A brand-new GitHub OAuth app shows warnings on its consent screen (not owned by GitHub, created less than a day ago, fewer than 10 users). Early users may hesitate. This is now in the guide.

### What I couldn't verify

- **Slack:** not hand-tested. I don't have a personal Slack workspace.
- **LinkedIn:** not hand-tested.
- **Google:** only partly. I created a project, turned on the Gmail API and opened the branding form.

## Known limits

- **Free AI models:** Gemini Flash rarely finished in time, so most live guides are written by Flash-Lite. They're thinner: 9–20 claims, against 18–38 in the library.
- **Too careful about reviews:** the live agent marked optional reviews as required for Slack and Gmail. It also misses gotchas that aren't on a provider's main setup pages.
- **Old pages:** search sometimes returns outdated pages (e.g. Xero blog posts from 2019–2021).
- **Unclear names:** the agent rarely stops to ask which app you meant.
- **Capacity:** one live run at a time, and daily caps (60 runs, 15 per visitor) to protect the free quotas.

## How I'd get to 100 apps

1. **Generate drafts.** Run the agent in bulk over Composio's toolkit list (`npm run generate -- "<app>" --save`). The free tier allows about 60 runs a day. A paid model key removes that limit and gives deeper guides.
2. **Hand-pick the top 20.** A person turns the 20 most-used apps into library guides with exact quotes. `npm run fetch-sources` checks every quote against the live page.
3. **Catch outdated guides.** Re-run `fetch-sources` every week. If a quote has disappeared, the guide gets flagged.
4. **Re-test by hand.** Hand-test the top 10 every 3 months. Console wording changes fastest, like GitHub's just did.

## Run it locally

You need Node 22.

**1. Install**

```bash
npm install
```

**2. Create your env file**

```bash
cp .env.example .env.local
```

**3. Add 2 free keys to `.env.local`**

| Key | Where to get it |
| --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | aistudio.google.com/apikey |
| `TAVILY_API_KEY` | app.tavily.com |

**4. Start the app**

```bash
npm run dev
```

Without Upstash Redis keys, guides are saved to the local `.data/` folder.

### Other commands

| Command | What it does |
| --- | --- |
| `npm test` | Run the tests |
| `npm run typecheck` | Check types |
| `npm run build` | Production build |
| `npm run generate -- "Shopify" --save` | Run the live agent from the terminal |
| `npm run fetch-sources`, then `npm run build-library` | Re-check library quotes and rebuild the 4 guides |

## Where things are

| Folder | What's inside |
| --- | --- |
| `src/lib/pipeline/` | The live agent's 5 steps |
| `src/lib/llm/` | The model chain and prompts |
| `src/lib/evidence/` | Quote and number checks |
| `src/lib/scoring/` | Difficulty, time and who-does-what tables |
| `src/data/drafts/` | The hand-written library guides, with their quotes and hand-test notes |
| `src/data/audit.json` | Hand tests, claim checks, comparisons, what I learned |
| `scripts/` | Command-line tools |
| `tests/` | Tests |
