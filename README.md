# FlatList

One grocery list for a whole flat. Everyone adds what they need and how badly
they need it; whoever goes to the supermarket buys the lot, photographs the
ticket, and the app reads it, ticks off what was on the list, and works out who
owes what.

Built for a flat in Spain — euros, Spanish supermarket ticket layouts, and the
abbreviations Mercadona and Lidl print.

## What it does

**The list.** Realtime, so an item added on one phone appears on the others
immediately. Type `2 leche` and it reads the quantity. Filter by flatmate.

**Walking home?** One tap collapses the list to what's actually urgent, ranked
by how many flatmates are waiting on each thing — for deciding what to carry
when you have one free hand.

**Heading to the shop.** Announce a run and everyone gets a push notification
with fifteen minutes to add anything urgent, straight from the notification.
A banner shows across the app while someone is out.

**Ticket scanning.** Photograph the receipt. Claude reads every line, expands
the abbreviations, and matches lines against what people asked for. A matched
line takes its item off the list; deleting or re-pointing that line puts it
back.

**Nothing gets charged by guesswork.** See below — it's the most important
rule in the app.

**Balances.** Splitwise-style running tally, reduced to the fewest transfers
that clear it, with the recipient's phone number and the exact amount ready to
copy into Bizum.

**Who's actually been going.** Shops done per person over the last ten trips,
shown next to the money. Money settles itself; the legwork doesn't.

**Price memory.** Every scanned ticket records what things cost, so the
shopping screen estimates the basket before you leave and flags anything that
looks dearer than usual.

**Staples.** Works out what the flat rebuys and roughly how often, and offers
things that are about due. Three purchases minimum before anything counts as a
habit, so one-offs never become suggestions.

**List decay.** Anything unbought after a fortnight gets a "still need this?".
Keep or remove. Without it the list turns to noise and the urgent flag stops
meaning anything.

**Out of stock?** Standing in the aisle with an empty shelf, it suggests
substitutes that work for every flatmate's allergies and diet at once.

Installs to the home screen as a PWA. No app store.

## The rule that matters most

**A line nobody asked for is never split automatically.**

The obvious design is to take unrecognised lines and divide them across the
flat. Do that and your flatmates silently pay a euro fifty each for the bottle
of wine you bought yourself. Nobody notices for three weeks. Then someone does.

Flatmates avoid confrontation about small money — that's the entire reason this
app exists. A system that quietly produces small wrong charges doesn't get
corrected, it gets abandoned. So an unmatched line arrives *undecided*, the
review screen deals them out one at a time with one-tap answers, and the trip
cannot settle until every line has an owner. That last part is enforced by a
database trigger, not just the UI, because the ledger is the thing that must
never be wrong.

## Setting it up

### 1. Supabase

Create a free project at [supabase.com](https://supabase.com), then run both
migrations in order. Either paste them into the SQL editor, or use the CLI:

```bash
supabase link --project-ref your-project-ref
supabase db push
```

That creates the tables, row-level security, the balance and staples functions,
the receipts storage bucket, and the realtime publication.

In **Authentication → URL Configuration**, add your site URL and
`http://localhost:3000/auth/callback` as a redirect URL.

### 2. Environment

```bash
cp .env.local.example .env.local
```

Supabase URL and anon key come from **Project Settings → API**. The Anthropic
key comes from [console.anthropic.com](https://console.anthropic.com). For push
notifications, generate a VAPID pair:

```bash
node -e "console.log(require('web-push').generateVAPIDKeys())"
```

The Anthropic and VAPID private keys are read server-side only. Never prefix
either with `NEXT_PUBLIC_` — that ships them to the browser.

### 3. Run

```bash
npm install
npm run dev
```

Open <http://localhost:3000>, sign in with a magic link, create a flat, and
send the six-character invite code from the settings screen to your flatmates.

### Notifications on iPhone

iOS only gives the Push API to installed PWAs. On an iPhone: open the site in
Safari, Share → Add to Home Screen, then open it from the home screen and turn
notifications on in settings. Everywhere else it works in the browser. Without
push, shop runs still show the in-app banner — nothing breaks.

## Deploying

Push to a Git repo and import it on [Vercel](https://vercel.com). Add the same
environment variables, set `NEXT_PUBLIC_SITE_URL` to the deployed origin, and
add `https://your-app.vercel.app/auth/callback` to the Supabase redirect list.

## Model choice and cost

| Job | Model | Roughly |
| --- | --- | --- |
| Reading a ticket | `claude-sonnet-5` | ~€0.02 per ticket |
| A ticket Sonnet struggled with | `claude-opus-5` | ~€0.05, and only when needed |
| Substitutions in the aisle | `claude-sonnet-5` at low effort | well under a cent |

Sonnet 5 is the first Sonnet-tier model with high-resolution vision, which is
what faded thermal print needs. `needsSecondOpinion` in
[`src/lib/read-receipt.ts`](src/lib/read-receipt.ts) escalates to Opus only when
the cheap pass reports poor legibility, returns nothing, or produces lines that
don't add up to the printed total — so the expensive model runs when it will
actually change the answer, and that last check is what catches a confident
misread.

Override with `RECEIPT_MODEL`, `RECEIPT_MODEL_FALLBACK` or `SUBSTITUTE_MODEL`.

At a flat's volume — twenty-odd tickets a month — this runs well under €1/month.

## What isn't built: live supermarket prices

Price estimates come from **your own scanned tickets**, not from supermarket
price feeds. That was a deliberate call.

Mercadona, Lidl, Carrefour and Dia publish no public price API. The options are
unofficial JSON endpoints that some apps lean on, or scraping the storefronts —
both break without notice, and both sit somewhere between discouraged and
prohibited in those sites' terms. Building spending estimates on that
foundation means the feature silently stops working and nobody knows why.

Learning from your own receipts avoids that and is more accurate anyway: it
knows what *your* shop, in *your* neighbourhood, actually charged you. The cost
is a cold start — the first shop or two shows "new" instead of a price.

To add live prices later, the shape is a `price_sources` table plus an adapter
per chain feeding the same `price_history` index the estimator already reads.
Nothing above it would change.

## No meal planner, on purpose

There was one; it was removed. Meal planners are a feature graveyard — people
use them twice and never again, because deciding what to eat is a mood problem,
not an information problem.

The dietary profiles stayed, aimed at the moment they actually decide
something: the shelf is empty, you're improvising for four people, and you
can't remember whether Marc's thing is gluten or lactose. Allergies are treated
as absolute, exclusions honestly, and anything where an allergen commonly hides
in a processed product comes back with the label wording to check.

## How the money works

Everything is integer cents, never floats: split €10.00 three ways in floating
point and the balances stop summing to zero. `splitCents` hands remainder cents
to the first people in the list so parts always add back to the whole.

A receipt line matched to a request is charged to whoever asked for it.
Everything else goes through the review pass above.

`simplifyDebts` reduces net positions to the fewest transfers by repeatedly
settling the largest debtor against the largest creditor. That isn't provably
minimal — the problem is NP-hard — but it never exceeds n−1 transfers and in a
flat of four or five it's the answer a person would reach for anyway.

## Layout

```
src/
  app/
    (app)/           screens behind the tab bar
      list/          the shared list, staples, decay
      shop/          in-store companion with price estimates
      substitute/    what else works when the shelf is empty
      tickets/       scan, history, and the review screen
      balance/       who owes what, settling up, who's been going
      settings/      profile, diet, phone, notifications, invite code
    api/
      receipt/       ticket photo -> structured line items
      substitute/    flat's constraints -> alternatives
      runs/          announce a shop run, notify everyone
      push/          store and remove device subscriptions
    login/           magic link
    onboarding/      create or join a flat
  components/
  lib/
    read-receipt.ts  the vision call and the escalation rule
    balances.ts      debt simplification
    money.ts         cents arithmetic and Spanish formatting
    match.ts         fallback fuzzy matching for manual entry
    push.ts          subscription lifecycle, client side
    send-push.ts     VAPID signing and delivery, server side
  proxy.ts           session refresh and route guarding
public/
  sw.js              service worker: push only, no offline caching
supabase/
  migrations/
    0001_init.sql              schema, RLS, balances, storage
    0002_review_runs_...sql    forced review, runs, push, staples, decay
```

## Tests

```bash
npm test
```

Covers the parts where a bug costs real money: cents arithmetic, remainder
splitting, and debt simplification.
