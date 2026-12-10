# OAuth Setup Guide

A website that tells developers how to set up an OAuth app with a provider like Google or Slack, and how long approval will take.

| What | Link |
| --- | --- |
| Try it | https://oauth-setup-guide-app.vercel.app |
| Library | https://oauth-setup-guide-app.vercel.app/library |

This README follows the same 4 sections as the submission PDF, then adds known limits and how to run it.

## 1. Problem statement

**The setup.** Say you're building an AI assistant that reads your users' Gmail. Each user has to sign in to Google and click "Allow". Before Google will show that screen, you have to register your product with Google. That registration is called an **OAuth app**, and Google is the **provider**.

**The problem.** Every provider handles this differently:

- Some let you register in a few minutes. GitHub has no review at all.
- Others review your app before real users can use it. For Gmail, the review can take weeks, and reading email also needs a yearly security check.
- The rules are spread across many docs pages. Before starting, a developer can't tell how long it will take or what might block them.

**Where Composio fits.** Composio connects AI agents to apps like these, and already has its own OAuth app for many providers. A developer still needs their own when Composio doesn't have one for that app, or when they want users to see their own product's name on the "Allow" screen.

**What I built.** A website where you type an app's name and get a guide to setting up its OAuth app. An AI agent writes the guide in 15 seconds to 2 minutes. There's also a library of 4 ready-made guides.

**My focus.** The question developers can't answer today: how long will this take, and what's in the way?

**What I chose not to build:**

- **Sending the app for review for you.** Some providers, like Google, make you fill in a form and send your app for review. The guide tells you what the review needs, but you fill in the form and send it yourself. It needs your login and your company's details, which a bot shouldn't handle.
- **Screenshots.** Each step is written in words, like "click New OAuth app", instead of a picture of the screen. Providers redesign their screens often, so pictures go out of date fast. In my GitHub test, the button names had already changed.

## 2. Product decisions

My top 5 product decisions. Each came from something I saw while building and testing. The last column is what each one costs, or what I'd improve next.

| Decision | Why | Trade-off |
| --- | --- | --- |
| **1. Show hands-on time and approval wait separately, at the top.** | GitHub has no review; Gmail's can take weeks. The wait, not the work, decides when you can launch. | Many providers don't publish wait times, so the wait is often "unknown". |
| **2. Tag every step: Agent can do, You or Provider wait.** | An agent can fill in forms, but signing in, accepting terms and verifying a business need a person. | The tags come from reading the docs, not from an agent actually doing the steps. |
| **3. Each statement links to its reference, and code checks it.** | So developers can check any statement themselves. And the AI gets things wrong: it turned DocuSign's "48 hours" into "48 business days". | Code checks the words are on the page, not that the AI understood them or that the page is current. |
| **4. Trust the provider's own current pages first. Other sites only fill gaps.** | For Xero, the AI read 5-year-old blog posts. For Spotify, it trusted someone else's guide to Spotify's old process. | If search hasn't found the provider's newest page yet, the guide can still be out of date. |
| **5. Rate the hardest case, and show when each harder step applies.** | With Gmail, sign-in is easy, but reading email needs Google's review and a yearly security check. A range like "Easy to Very hard" didn't tell people what to expect. | Someone who only needs sign-in sees "Very hard" first. Better: let them pick what their app needs, and rate that. |

More detail: [docs/DECISIONS.md](docs/DECISIONS.md)

## 3. Implementation

### The two parts

- **Live agent:** type any app's name or website. The agent writes a guide, and the guide gets its own link you can share.
- **Library:** 4 apps I picked because each is hard in a different way.

| App | Why it's in the library |
| --- | --- |
| GitHub | No review at all |
| Slack | A review only if you list the app in Slack's app store, which can take up to 10 weeks |
| Gmail | Reading email needs Google's review, plus a yearly security check by an outside company |
| LinkedIn | Anyone can add "Sign in with LinkedIn", but some of LinkedIn's other features need its approval |

### What a guide shows

Each guide has 3 tabs:

| Tab and what it shows | The question it answers |
| --- | --- |
| **Overview:** the difficulty (Easy to Very hard), the hands-on time, and the wait for approval, shown separately. | How hard is this, and how long will it take? |
| **Steps:** what to have ready, then each step tagged **Agent can do**, **You** or **Provider wait**, the gotchas, and "If you get stuck" with an email to the provider. | What do I do, what can an agent do for me, and what do I do when I'm blocked? |
| **References:** every web page and live check the guide is based on. | Where does each statement come from? |

### How a guide shows what's proven

Every statement ends with a label and a number, like **Sourced [3]**. The number opens the source on References. The guide sets the label itself:

| Label | What it means |
| --- | --- |
| **Tested** | Checked directly with the provider, not just read on a page. Most providers publish a small public file listing their sign-in addresses, and the agent downloads it. |
| **Sourced** | A web page says so. |
| **Uncertain** | Nothing found backs it up. |

**How code checks the AI.** The AI writes the guide, but it has to point to the exact passage on a web page behind each statement. Then code (not AI) checks two things:

1. Is that passage really on the page? If not, the statement is marked Uncertain.
2. Is every number in the statement (a wait, a price, a user limit) in that passage? If not, the number is deleted.

### How the agent works

When you type an app's name, the agent goes through 5 steps. Example: you type "Notion".

1. **Work out what you mean (AI).** The AI decides which product "Notion" is, which company runs its developer program, and where its developer docs are. If a name could mean two products, it asks you.
2. **Read the docs (code).** Code searches the web, mostly on the provider's own websites, and reads the pages it finds. It also downloads the provider's public sign-in settings file (the Tested check above).
3. **Look for what's missing (code).** Code checks 4 questions: is there a review, how long does it take, is there a user limit before the review, and what does the review ask for? If no page answered one, it searches again for it.
4. **Write the guide (AI).** The AI writes the guide using only the pages from steps 2 and 3, and points to the passage behind each statement.
5. **Check the guide (code).** Code runs the checks above: each passage must really be on its page, and each number must be in its passage.

**Why it's split this way:** the AI is good at understanding and writing text, so it does steps 1 and 4. Plain code does the rest, because code does the same thing every time and can't make things up.

**Built with:**

| Tool | What it does |
| --- | --- |
| Next.js, Vercel | Next.js is the framework the website is built with. Vercel hosts it. |
| Gemini | Google's AI model, on its free plan. It does steps 1 and 4. |
| Tavily | A web search service made for AI agents. It does the searching in steps 2 and 3. |
| Upstash Redis | A small online database. It saves each finished guide, so its link keeps working. |

## 4. Tests

**Automated tests:** 93 tests check the code: that quotes and numbers are matched correctly, that the difficulty level comes out right, that web pages are read correctly, and that the 4 library guides pass the same checks.

### Hand test: GitHub

Code checks can't tell if a page is out of date or if the AI misread it, so I also followed the GitHub guide's steps myself on GitHub's real website. I created an OAuth app using Composio's **redirect URL** (the address GitHub sends users back to after they click "Allow"), went as far as the "Allow" screen, then deleted the app.

#### What I found

1. **Names had changed.** The guide said "callback URL", like GitHub's docs. The real form says "Redirect URIs", and the button says "New OAuth app".
2. **A step was missing.** Composio's docs say to enter the redirect URL in Composio yourself. If you don't, some Composio tools use an older address, GitHub sees the two don't match, and it blocks the sign-in.
3. **A warning wasn't mentioned.** GitHub's "Allow" screen tells users when an app is less than a day old and has fewer than 10 users. This can put early users off.

#### What I fixed

- The guide now uses the real names, has the missing step, and mentions the warning. These are marked Tested, so readers know I saw them on the real screen.
- "If you get stuck" now covers the redirect error and how to fix it.

#### How I stop this from happening again

- A script re-reads every page the guide cites and checks that each quote is still there. When I re-ran it, all 23 quotes were still on GitHub's 6 pages.
- It checks quotes, not whole pages. GitHub had changed every page by adding a menu, but no facts changed. A whole-page check would have raised a false alarm.
- The script can't catch docs that are behind the real screen, like the renamed field. Only a person doing the steps catches that, so a hand test stays part of checking a guide.

#### What I couldn't test

- Organisation approval: it needs a GitHub organisation with restrictions turned on, and a second person.
- A full sign-in: I stopped before creating the client secret (the app's password).
- The limit of 5,000 requests an hour: testing it means sending 5,000 requests.

## Known limits

- **Shorter live guides:** on the free plan, the bigger Gemini model finished only 3 of 18 writing attempts in time, so live guides use smaller, faster models. They have 9–20 statements, against 18–38 in the library guides.
- **Missed gotchas:** the agent misses gotchas that aren't on a provider's main setup pages.
- **Unclear reviews:** when a provider's page doesn't say whether every app needs a review, the guide shows "Unclear if every app needs this" and adds the question to the email to the provider.
- **Very recent changes:** a search engine can be days behind a provider. When I checked Spotify, it had just renamed its tiers, and the agent couldn't find the new pages. When only another site describes a review, the guide now warns it may be out of date.
- **Undated blog posts:** the agent skips blog posts older than 2 years, but many blogs hide their date. References marks those "Date unknown".
- **Picking the wrong app:** the agent asks when a name clearly has two meanings (like Sage), but it can still guess wrong. Each guide says which app it picked, with a "Not the app you meant?" link.
- **Hand tests:** I hand-tested GitHub, up to the "Allow" screen. Gmail only partly: the setup stopped at Google's branding form, which needed a personal email address and accepting Google's policy. Slack and LinkedIn aren't hand-tested.
- **Capacity:** one live run at a time, and daily caps (60 runs, 15 per visitor) to protect the free quotas.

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
| `npm run fetch-sources`, then `npm run build-library` | Re-check the library guides' quotes against the live pages, then rebuild the 4 guides |

## Where things are

| Folder | What's inside |
| --- | --- |
| `src/lib/pipeline/` | The agent's 5 steps |
| `src/lib/llm/` | The AI models and prompts |
| `src/lib/evidence/` | The quote and number checks |
| `src/lib/scoring/` | Difficulty, time and who-does-what |
| `src/data/drafts/` | The library guides' drafts, with their quotes and hand-test notes |
| `src/data/audit.json` | Hand tests and what I learned from them |
| `scripts/` | Command-line tools |
| `tests/` | Tests |
