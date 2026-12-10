# OAuth Setup Guide

Type an app name or website. Get a guide to setting up its OAuth app and getting it approved.

## Links

| What | Link |
| --- | --- |
| Live site (try the live agent with any app name) | https://oauth-setup-guide-app.vercel.app |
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

- **Verdict:** difficulty (one level from Easy to Very hard, for the hardest case), hands-on time, and approval wait.
- **What you need** before you start, and the gotchas.
- **Steps**, each marked agent, you or waiting on the provider, with the reason a person has to step in.
- **Agent brief:** text you can copy into your own agent.
- **Email to the provider:** ready to send, asking about anything still unclear.

### 4. Every claim has a label

The guide sets these labels itself, from how each claim was checked. Nobody marks them by hand.

| Label | What it means |
| --- | --- |
| **Tested** | Checked against the provider's live system, not just read on a page. In every guide, the agent reads the provider's public OAuth settings file (for example, its sign-in URL). In the GitHub library guide, it also means I did the step by hand in GitHub's console |
| **Sourced** | Quoted from an official or third-party page. Code checks the quote is really on the page |
| **Uncertain** | Nothing found backs it up yet |

## Product decisions

| What I decided | Why |
| --- | --- |
| **The AI writes, code checks.** Code labels every claim, and deletes any wait, cost or user limit whose number isn't in the page it cites. | In testing, the AI turned DocuSign's "48 hours" into "48 business days". |
| **Every statement links to its source.** Each line on Overview and Steps ends with a number like [3]. It opens the page it came from, or the live check I ran. | You can check anything in one click instead of trusting the AI. |
| **Each review says who needs it: every app, some apps, or "unclear".** It counts for every app only if its page says so. If the page doesn't say, the guide shows "Unclear if every app needs this" and adds the question to the email for the provider. | The live agent marked Slack's optional Marketplace review and Google's Gmail verification as required for everyone. |
| **Difficulty is one level, for the hardest case.** The card says "hardest case" and shows the easiest case under it. "Why Very hard?" names the step that sets the rating, then a table of when each harder step applies. | For Gmail, sign-in is easy, but reading email needs Google verification and a yearly security assessment. A range like "Easy to Very hard" was hard to compare, and a plain list of steps was confusing. I copied how car safety ratings and SSL Labs explain a worst-case grade. |
| **Library guides go through the same checks.** | Then they work as an answer key to measure the live agent against. |
| **Missing info gives a thin guide, not a refusal.** The guide lists what it couldn't find and drafts an email asking the provider exactly that. | Knowing what's unknown is still useful. |
| **Each guide has 3 pages: Overview, Steps and References.** | You want the overview first, then the steps to follow, and the sources only when you want to check something. |
| **Docs before blog posts.** The agent reads the provider's docs first and skips blog posts older than 2 years. References shows each page's date when it's known. | For Xero, the agent read blog posts over 5 years old and none of the current docs. |
| **Each guide says which app it picked.** If a name has two clear meanings (like Sage), the agent asks first. Otherwise the guide has a "Not the app you meant?" link. | The agent used to guess without saying, and a wrong guess wastes a 2-minute run. |
| **The same 5 steps on every run:** identify the app, gather sources, fill gaps, write, check. The AI does 2 of them, code does the rest. | A run has to finish in under 2 minutes on free tiers, and I want every run to be easy to explain. |
| **If the AI runs out of quota, show what it found.** The Steps page shows the raw text from the sources instead of an error. | You still get something. That page isn't kept as the app's guide, so the next search tries again. |
| **A review only a third-party page describes lowers confidence.** | Spotify's guide quoted a third-party page that described the process before Spotify changed it. |
| **Fast models first.** | On the free tier, the bigger Gemini model finished only 3 of 18 writing attempts. The downside is thinner live guides. |

More detail: [docs/DECISIONS.md](docs/DECISIONS.md)

## Checking a sample

The brief asks me to check some of the guides against reality. I did three checks:

1. **GitHub:** I followed my own GitHub guide and created a real OAuth app.
2. **The 4 library apps:** I ran the agent on GitHub, Slack, Gmail and LinkedIn, and compared its guides with the ones I wrote.
3. **Spotify:** I checked a guide the agent wrote on its own, line by line, against Spotify's docs.

The code checks catch made-up quotes and numbers. They don't catch a real passage the AI reads wrongly, or a page that's out of date. These checks look for those.

### 1. GitHub: I did the setup myself

I picked GitHub because it's the one guide I could check both ways: against its sources, and by setting it up myself.

| How I checked | What I did |
| --- | --- |
| Set it up by hand | Created a real OAuth app with Composio's callback and opened the consent screen, then deleted the app. I never generated a client secret. |
| Re-read the sources | Code re-read GitHub's 6 docs pages and found all 23 quotes still on them. |
| Read every claim | Checked each claim against the quote it cites, and looked up the Composio steps in Composio's docs. |

#### What I corrected

- **Out-of-date labels** (from the hand test): GitHub's docs still say "callback URL", but the form now says "Redirect URIs", and the button says "New OAuth app".
- **A missing step** (from Composio's docs): you have to set the redirect URI in Composio yourself, because some toolkits default to an older callback that won't match the one you registered on GitHub. I added it to the steps, and added a "redirect error" fix under "If you get stuck".
- **Steps with no source:** the Composio callback URL and the "Use your own developer credentials" setting weren't cited. Both now cite Composio's docs.
- **A weak citation:** the guide said GitHub recommends GitHub Apps, but its quote only listed their features. It now quotes GitHub's own words: "In general, GitHub Apps are preferred over OAuth apps."

#### What I learned

- A brand-new app's consent screen warns users that it isn't owned by GitHub, was created less than a day ago and has fewer than 10 users. Early users may hesitate, so this is now in the guide.
- Checking whether a page changed isn't enough. All 6 pages had "changed" since I wrote the guide, but only because GitHub added a "Copy markdown / Ask Copilot" menu. Checking the quotes is what tells you whether the facts changed.

#### What I couldn't verify

- **Organisation approval:** this needs an organisation with access restrictions turned on and a second user, which I don't have.
- **A full connection:** I stopped before generating a client secret, so I never saw a connection go live or ran a tool call.
- **Rate limits:** the 5,000 requests an hour per user comes from GitHub's docs. I didn't test it.

### 2. The agent's guides compared with mine

I ran the live agent on the same 4 apps as the library and compared its guides with mine:

| App | The agent said | My guide says | What I did |
| --- | --- | --- | --- |
| GitHub | No review; organisation owners may need to approve | Same | Nothing to fix |
| LinkedIn | Easy, no review. It thought the provider was Microsoft, because LinkedIn's docs are on a Microsoft site | Hard for some APIs: LinkedIn reviews them | Fixed how it identifies the app. The next run found the reviews |
| Slack | Every app needs Slack's review | Only apps listed on the Slack Marketplace | Fixed: a review counts for every app only if its page says so |
| Gmail | Very hard; wait 5–7 days | Very hard; wait up to about 2 months | Not fixed yet: it merged Google's 3 separate reviews into one |

### 3. Spotify: a guide the agent wrote on its own

This is the stronger test, because I didn't write this guide. I ran the agent for Spotify and checked each of its 15 claims against Spotify's current docs. I picked Spotify because it has changed its developer rules more than once recently.

#### What it got right

- A new app allows only 5 allowlisted users, and the app owner needs Spotify Premium.
- Create the app in the dashboard and accept the Developer Terms.
- The redirect URI must be HTTPS or a loopback address like `http://127.0.0.1:3000/callback`. `localhost` is rejected.
- Users who aren't allowlisted get a 403 error. Refresh tokens expire after about 6 months.

#### What it got wrong

- **Old names:** it said "Development Mode" and "Extended Quota". Spotify recently renamed them the **Personal tier** and the **Business tier**.
- **Old process:** it described a "quota extension request" questionnaire. Now you apply for the Business tier with your company details, and Spotify verifies the business.
- **A wait Spotify no longer publishes:** "up to 6 weeks" came from a third-party guide. Spotify's policy now says it makes "no guarantees or promises on processing times".
- **A missed gotcha:** only a registered business can apply, so an individual's app stays at 5 users. The Personal tier is for non-commercial use only.

**Why:** the search engine didn't have Spotify's new pages yet, so the agent leaned on a third-party guide written before the change. Every quote was really on its page, so code passed it all and the guide said its confidence was "high". **Sourced means a page says it, not that it's still true.**

#### What I corrected in the agent

1. **Moved pages:** Spotify's old "quota modes" page now redirects elsewhere, but the agent used the search engine's old copy. Now it checks a page still exists and reads the live page if it moved.
2. **Duplicates:** the same page as `.md` and HTML, and the same live check listed twice, now count once.
3. **Official pages first:** the AI is told to take names, review steps and waits from official pages when one covers them, not from third-party guides.
4. **Honest confidence:** a review that only a third-party page describes now lowers confidence. On the re-run, the guide says: "Only a third-party page describes Extended Quota Review, and it may be out of date."

#### What I couldn't verify

- **The Business tier review time:** Spotify doesn't publish it.
- **What business verification needs:** the application form needs a sign-in.
- **A new policy line:** Spotify's updated Developer Policy says "Do not create an agent or assistant (including any AI agent or AI assistant)…". It's unclear whether that covers an AI agent using Spotify through Composio. That's a question for Spotify.
- **A real setup:** this needs a Spotify Premium account.

## Known limits

- **Free AI models:** Gemini Flash rarely finished in time, so most live guides are written by Flash-Lite. They're thinner: 9–20 claims, against 18–38 in the library.
- **Missed gotchas:** the agent misses gotchas that aren't on a provider's main setup pages. (It used to mark optional reviews as required too. Now a review counts for every app only if the cited page says so.)
- **Undated blog posts:** the agent reads docs before blog posts and skips blog posts older than 2 years. But many blogs (like Xero's, on Medium) hide their date, so References marks those "Date unknown".
- **Picking the wrong app:** the agent now asks when a name clearly has two meanings (like Sage), but it can still guess wrong. Each guide says which app it picked, with a "Not the app you meant?" link.
- **Very recent changes:** a search engine can be days behind a provider. Spotify renamed its tiers 2 days before my check, and the agent couldn't find the new pages. When only a third-party page describes a review, the guide now says so.
- **Hand tests:** I fully tested GitHub by hand. I didn't test Slack or LinkedIn, and Google only partly.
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
