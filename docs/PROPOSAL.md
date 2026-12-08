# Proposal: tell developers when to start, not only how long it takes

## The problem the brief does not name

The brief asks: "how long will approval take?" The question that costs Composio's customers money is a different one: **"when did I need to start?"**

- Most teams start on Composio's shared (managed) OAuth app, because it works in minutes.
- They learn they need their own app only when they hit a wall: a permission the shared app does not have, shared rate limits, or the price after the included shared-app calls.
- Approval then takes days to weeks. Meanwhile every new user connects through the shared app, and each of them has to reconnect after the switch.

## Evidence (all public, read 2026-12-06)

- **Price.** On Pro, 20K shared-app calls a month are included, then each costs $0.002 (Gmail, Slack, HubSpot…) or $0.01 (Salesforce, LinkedIn…). On your own app, 100K calls are included, then $0.0003 each. Example: 100K Salesforce calls a month cost about $829 on the shared app ($29 + 80K × $0.01) and $29 on your own. ([pricing](https://composio.dev/pricing))
- **Reconnects.** Composio's docs: users "reconnect once when you do, so an earlier move means fewer people to reconnect." ([managed vs custom auth](https://docs.composio.dev/docs/authentication/custom-app-vs-managed-app))
- **The moment of discovery is a support reply.** A customer needed a HubSpot permission the shared app lacks. Composio's answer: use your own OAuth app; getting the scope approved "is on hubspot's end", with no estimate. ([issue 5616](https://github.com/ComposioHQ/composio/issues/5616))
- **Traps appear late.** A customer could not pass Google verification because registering Composio's callback put composio.dev among their authorised domains, which they cannot prove they own. ([docs PR 5453](https://github.com/ComposioHQ/composio/pull/5453), open)

Honest label: "developers find out too late" is a well-supported hypothesis, not a measured fact. Composio's usage data can confirm or kill it.

## What I built

A **Start-by planner** on every guide. You enter users now, new users per week and calls per user. It shows when you pass the shared-app allowance, the monthly cost on each app, how many users would reconnect if you start today or wait, and the date to apply. Approval time comes from the guide's evidence; if no source states one, it asks for your estimate instead of guessing.

## How Composio could ship it

1. **At half the shared-app allowance,** a dashboard notice with the projected date you pass it and a link to the provider's guide.
2. **On a "scope not available on the managed app" error,** show that provider's approval path and expected wait, right there.
3. **Next to "Use your own developer credentials,"** show the approval estimate for that provider, so the choice is made with the time in view.

## How to measure it

- Share of accounts that create their own auth config **before** passing the allowance or hitting their first scope error.
- Days from first shared-app connection to own app live, and users reconnected per move.
- Support tickets about shared-app scopes and rate limits.

**The trade-off to own:** this moves customers off shared-app calls that Composio prices higher. It trades some usage revenue for fewer support tickets, fewer shared rate-limit incidents and customers who stay. Composio's docs already lean this way ("move to your own OAuth app as you scale").

## A second reader

Composio's integrations team runs the same approval process for its shared apps (the HubSpot scope above is one). The live agent is the research step for adding a provider or asking for a new scope.

## Considered, not chosen

A permission planner, guides that flag themselves when their sources change, a note for a customer's IT admin, and drafted review materials. Dropped for lack of evidence: "which approval to start first across several apps".
