# Plan: pause or continue construction after a confirmed alert

Dec 24, 2026 · status: plan, nothing below is built yet · tasks P0-35 to P0-41 in `BACKLOG.md`

## The gap

EcoListen can say **what** was heard, but not **what the corp should do next**.

- The event page ends at a label ("Loud machinery", "Gibbon call") and a list of who is told
  ("Rangers, corp"). Step 5 sends no instruction.
- The corp's *Construction control* page pauses work for only four animal labels
  (`PAUSE_LABELS` in `construction/page.tsx`). The list is fixed in the web code, and the pause shows
  while the alert still waits at step 4, before a person has confirmed it.
- Machinery in quiet hours, blasting at night, repeated noise, gunshots and "cannot monitor" get no
  advice at all.
- *Decision support* answers a different question: whether to build at a candidate site
  (avoid first / survey more). It says nothing about projects already being built.

## What we add

Every event that a person confirms at step 4 gets **one action advice**. A versioned rule set computes
the advice; no AI is involved. The advice goes to the people who must act, they reply, and each step
is written to the hash-chained log.

```mermaid
flowchart LR
  A[Step 4: a person confirms<br/>the label and the context] --> B[Rule set<br/>da-nang-advice-0.1]
  B --> C{Advice}
  C -->|pause| D[Corp: pause loud work<br/>in the zone]
  C -->|stop now| E[Corp: stop, commitment broken]
  C -->|continue| F[Corp: continue, keep listening]
  C -->|patrol| G[Rangers: patrol;<br/>corp keeps workers away]
  D & E & F & G --> H[Corp or ranger acknowledges<br/>before a deadline]
  H --> I[Restart rule met<br/>and a person closes]
  I --> J[Public summary<br/>after 72 h, no points]
```

### Inputs (all known at step 4)

| Input | Source | Why |
|---|---|---|
| Confirmed label | Chosen by the person at step 4 | The loudness detector cannot name sounds, so the advice must never come from it |
| Time of the sound | Event | Compared with the project's working and quiet hours (A Vương 5: work 07:00–17:00, quiet 05:00–07:00) |
| Season | Region calendar in the rule set | Breeding and flood seasons; experts still need to confirm the dates |
| Zone | Project zone (10 km area on land, 500 m on piling) | Whether the sound concerns this project |
| Repeats | Confirmed events of the same label in the last 7 days | Repeated breaches become a commitment review |
| Monitoring state | Noise level, recorder online | High noise or an offline recorder means "cannot monitor", never "safe" |

### Starting rules (team proposal, not official)

| Confirmed sound | Context | Advice | Who acts | When work may restart |
|---|---|---|---|---|
| Gibbon, langur or hornbill | In the zone, 05:00–09:00 or in breeding season | **Pause** blasting, drilling and heavy trucks in the zone | Site manager | 2 h after the last call, and a person closes the alert |
| Gibbon, langur or hornbill | Outside those hours and seasons | **Continue**, keep listening | — | — |
| Dolphin (Jeju) | Before or during piling | **Pause** piling (UK JNCC 2010) | Site manager | 20 min after the last detection |
| Loud machinery or blasting | Inside working hours | **Continue**, keep the noise level on record | — | — |
| Loud machinery or blasting | Quiet hours or night | **Stop now**: this breaks the project's commitment; the corp replies within 24 h | Site manager; the moderator follows up | When working hours start |
| Loud machinery or blasting | Third confirmed time in 7 days | **Review the commitment**: noise barrier or a new schedule, recorded in the public log | Owner; the authority is told | After the review |
| Gunshot | Any | **Patrol**: a ranger matter, not a construction one; the corp keeps workers out of the zone until rangers clear it | Rangers | Rangers close the alert |
| Chainsaw (once a model exists) | Outside the licensed clearing area | **Stop clearing** there; the forest board checks the permit | Site manager, forest board | After the check |
| Noise too high, or recorder offline | Any | **Cannot monitor**: hold sensitive work in the zone during calling hours | Site manager | When the recorder hears again |
| Any other label | — | **A person decides**; no automatic advice | Moderator | — |

The numbers (2 h, 05:00–09:00, 3 times in 7 days) are placeholders. They must be shown as
"proposed by the team" until experts in Da Nang and the Jeju team replace them.

### Rules that keep it honest

- No advice before a person confirms. Until then the corp sees "being checked", not "pause".
  Jeju piling is the one exception: JNCC asks for a delay on detection, so the page shows it as a
  precautionary hold, labelled as such.
- At step 4 the moderator sees the advice that confirming will send, and may change it. A change needs a
  reason, and the reason goes into the log.
- The corp must acknowledge each advice: "paused at 06:12" or "continued, because …". It cannot close
  the alert. An acknowledgement that is late goes to the moderator queue.
- The public sees, after 72 h and without points, how often work paused this month and whether every
  advice was acknowledged.
- Each advice stores the rule-set version and the inputs it used, so a decision can be checked later.

## Tasks

| ID | Outcome | Needed for the pitch? |
|---|---|---|
| P0-35 | Advice rule sets (`da-nang-advice-0.1`, `jeju-advice-0.1`) and an API module that turns a confirmed event into advice | Yes |
| P0-36 | Step 4 shows the advice that confirming will send; the moderator may change it with a reason | Yes |
| P0-37 | Step 5 sends the advice; *Construction control* reads it from the API instead of `PAUSE_LABELS`, and pauses only after confirmation | Yes |
| P0-38 | The corp acknowledges (paused / continued with a reason); late acknowledgements go to the moderator queue | If time allows |
| P0-39 | Restart rule: earliest restart from the last detection, and a person closes the alert | If time allows |
| P0-40 | Public summary on the resident project page after 72 h: pauses and acknowledgements, no points | Phase 1 |
| P0-41 | Weekly work window per project ("when to build") from breeding and flood calendars and one cycle of recordings | Phase 1, design only |

Order: P0-35 → P0-36 → P0-37 makes the demo answer "what should the corp do now?" from a confirmed alert.
P0-41 needs data the team does not have yet: an expert breeding calendar, a flood-season calendar and at
least one cycle of on-site recordings.
