# Key decisions

## Scope: make the time on the path visible

The brief's core complaint is "hard to tell whether setup will take an hour or involve weeks". So every guide leads with hands-on time and waiting time, shown separately, and with who is waiting on whom. Out of scope: actually submitting an app for a provider's review, and click-by-click screenshots (they go stale fastest).

## A fixed five-step agent, not an open-ended one

Identify (AI) → gather (code) → fill gaps (code) → write (AI) → check (code). Two AI calls per run.

- It finishes in one to two minutes on free tiers and fits the 300-second hosting limit.
- Every run can be explained: the page shows each step and the log.
- An open-ended browsing agent would be slower, costlier and harder to keep honest when it reads untrusted web pages.

## The writer never grades its own work

The AI only writes content and points each statement at numbered passages. Code then:

- labels each statement Tested, Sourced or Uncertain from what it cites;
- deletes any wait, cost or user limit whose number is not in the cited text;
- drops links outside the provider's own sites;
- computes difficulty, hands-on time and who does each step from fixed tables.

This keeps guides comparable, and a correction to (say) "who handles the client secret" is one line in one table, not a prompt change.

## Difficulty is one level, for the hardest case

Gmail is the reason: basic sign-in is easy; reading mail needs restricted scopes, a verification review and a paid security assessment. I first showed a range ("Easy to Very hard"), but it didn't tell people what to expect. Now the guide shows one level, for the hardest case, and a "Why Very hard?" table lists each harder step and when it applies. A review whose page doesn't say who needs it shows as "Unclear if every app needs this". Trade-off: someone who only needs sign-in sees "Very hard" first; the better fix is to let them pick what their app needs and rate that.

## Library guides use the same pipeline

The four library guides are drafts a person wrote from the providers' docs, citing exact quotes. A script fetches each page, checks every quote is on it, and runs the same `finalize()` the live agent uses. So library and live guides look and score the same way, and the library doubles as an answer key to measure the live agent against.

Only short excerpts around each quote are committed, not whole pages.

## Thin evidence gives a thin guide, not a refusal

The brief wants guides for apps outside the library. When sources are scarce, the guide says what was found, marks the rest Uncertain, and still gives a next step and a ready-to-send email to the provider asking the open questions. It only refuses when the input is not a software product.

## Free tiers only

Gemini (rotating across free models, with Groq as a reduced backup), Tavily search, Upstash Redis, Vercel Hobby. Consequences, stated openly: one live run at a time, daily caps, and an evidence-only fallback page when every AI model is out of quota.

## Security

- Text from web pages is data. The AI that reads it has no tools.
- The "brief for your agent" is built only from structured fields, so page text never reaches another agent as instructions.
- Fetches go to public https addresses only.
- Hand tests never save, show or record a client secret; test apps are deleted afterwards.
