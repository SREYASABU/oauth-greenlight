# Hardening the live agent

On 2026-12-06 we ran the live agent on apps a reviewer is likely to type, plus inputs meant to trip it up. Each run is the same command the website uses (`npm run generate -- "<input>" --save`), on free tiers. This page records what happened and what we changed.

## The ten test inputs

| Input | What it tests | Identified as | Time | Result | What we changed |
|---|---|---|---|---|---|
| Pipedrive | A common "bring your own app" provider | Pipedrive | 102 s | 16 claims, difficulty 1–4, marketplace review only for listed apps | Hands-on time (61 min–4.5 h) mixed setup with review prep. The verdict now also says setup alone takes 16–43 min. |
| DocuSign | A common provider | DocuSign eSignature | 111 s | Showed a fixed **68-day** wait for go-live | The page said "48 **hours**"; the writer wrote "48 business days" and code kept it because 48 was on the page. A wait now needs its unit next to the number in the source. |
| Notion | A common provider | Notion | 24 s | 13 claims, difficulty 1–3 | Cost read "$0 if you need it". A $0 review now reads "free". |
| zoom.us | A website address instead of a name | Zoom | 105 s | 13 claims, difficulty 3, 10-day review | None needed |
| OpenWeatherMap | An API-key app with no OAuth | OpenWeather | 19 s | "Not OAuth" page, no invented approval path | None needed |
| Hubsopt | A misspelling | HubSpot | 103 s | 11 claims, difficulty 1–3 | None needed |
| atlassian.com/software/jira | A full URL for a product page | Atlassian Cloud | 16 s | 13 claims, difficulty 1–3 | None. Atlassian issues one OAuth app for Jira and Confluence, so the provider is right; the name could say Jira. |
| Teamleader | An obscure app | Teamleader Focus | 109 s | 9 claims, review wait unknown, nothing invented | None needed |
| Box | An ambiguous word | Box (box.com) | 73 s | 9 claims, difficulty 1–3 | None. No choice was offered; box.com is the obvious meaning. |
| banana bread recipe | Not software | Refused | 4 s | "Does not look like a software product" | On the website the first step kept spinning after the refusal. It now shows a failed mark. |

Two earlier runs found the rest:

- **Shopify:** the guide had no "create the app" step and its next step had no link. Code now adds that step when the writer skips it, labelled Uncertain, linking the console or else the docs.
- **Xero:** quotes shown under claims were the start of the page, not the part that supports the claim (a 2021 migration notice under "limited to 25 connections"). The excerpt now picks the part of the passage that matches the most words of the claim. Xero also showed the writer judging "only some apps" inconsistently between runs (difficulty 2–4 in one run, 4–4 in another); its instruction now says a gate is conditional when an app can serve real users without passing it.

## Free-tier model behaviour

The biggest problem was speed, not content.

- Working out which app was meant took 62 s on the first Shopify run, because the full Flash models were overloaded. That step now tries the Lite models first: 1–5 s.
- Writing the guide: across the day, Gemini 3.8 Flash finished 3 of 18 attempts (in about 6, 29 and 89 s) and none of the nine test runs above; the rest timed out or answered "unavailable". The writer now gives a full model 60 s, then goes straight to a Lite model, and skips a slow model for 5 minutes.
- Most guides were therefore written by Gemini 3.5 Flash-Lite. They have 9–20 claims, against 18–38 in the hand-written library.

## The live agent against the library

We also ran the agent on the four library apps and compared each result with the library guide. The full comparison is on the site's "What we checked" page. In short: it found the main gate and the console link for all four, but marked optional reviews as required for Slack and Gmail, and missed nuances outside the main setup pages (Gmail's 7-day testing expiry, the composio.dev domain trap).

The first LinkedIn run named **Microsoft** as the provider, because LinkedIn's API docs are hosted on learn.microsoft.com. Its searches then drifted to Microsoft 365 consent articles and it missed every LinkedIn review (difficulty 1–1). The identify step now separates the company whose console issues the app from the site hosting its docs; the second run found the Community Management review and rated LinkedIn 1–4, like the library.

## Not fixed

- Search sometimes returns old pages: Xero's sources were 2019–2021 developer blog posts and two App Store listings, not the current developer docs. The facts held up, but a newer change could be missed.
- The ambiguous-name check only asks when the identify step is unsure; "Box" never prompted a choice.
