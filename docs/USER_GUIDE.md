# EcoListen user guide (phase 0)

This guide covers every page of the EcoListen web app, grouped by the person who uses it. For each page it gives
the address, who opens it, what the page means and what you can do there. It also states what the page will not do.

The screenshots were captured with Playwright from the English UI on 24 December 2026, using the seeded demo data
(`seed --reset`). To capture them again, see [Recapturing the screenshots](#recapturing-the-screenshots).
The Vietnamese and Korean pages have the same layout. Labels of the main buttons in all three languages are listed in
[Button labels in vi, en and ko](#button-labels-in-vi-en-and-ko).

## Contents

1. [Before you start](#before-you-start)
2. [Who uses EcoListen](#who-uses-ecolisten)
3. [Pages for everyone](#pages-for-everyone)
4. [Residents (no account)](#residents-no-account)
5. [Corp site (companies)](#corp-site-companies)
6. [Staff site (moderators, rangers, administrator)](#staff-site-moderators-rangers-administrator)
7. [Two journeys across actors](#two-journeys-across-actors)
8. [Button labels in vi, en and ko](#button-labels-in-vi-en-and-ko)
9. [Recapturing the screenshots](#recapturing-the-screenshots)

## Before you start

**Start the app.** Follow [Start](../README.md) in the README. The web app runs at `http://localhost:3000` and the API at
`http://localhost:8000`.

**Addresses.** Every address starts with the language: `/vi`, `/en` or `/ko`. This guide writes the language as
`{locale}`, so `/{locale}/report` means `http://localhost:3000/vi/report` (or `/en/report`, `/ko/report`). Parts in braces
are filled in from the data: `{id}` is a project such as `a-vuong-5`, and `{code}` is an event code such as `AL-0142`.
The **VI · EN · KO** switch at the top right changes the language and keeps the page you are on.

**Sign-in is a demo.** Open **Sign in** and pick a sample person. There is no password. The choice is stored in a
browser cookie until you sign out with the arrow next to your name, at the bottom left. Real accounts come in phase 1.

**Labels you will see.** They are part of the honesty rules of the demo:

| Label or notice | Meaning |
|---|---|
| **Sample data** | Invented companies, people, documents and incidents. Plan 417, communes, tree cover and plant data are real, with sources. |
| **Simulated** | A detection or alert that did not come from real forest audio. |
| "No AI model yet" / loudness threshold | The ONNX models are not delivered. The detector flags loud, sudden sounds only, and a person decides every alert. |
| "not a biodiversity score" | Detector scores and site rankings are never a measure of biodiversity. |
| 0.1° grid, 72 h | Confirmed animal detections appear in public only on a 0.1° grid (about 10 km), 72 hours after a person confirms them. Recorder locations are never shown. |

## Who uses EcoListen

| Actor | Sample person | Site and start address | Can do (as the API checks it) |
|---|---|---|---|
| Resident | none, no account | Resident site, `/{locale}` | See the map and documents; send a report; follow it with its code; reply; confirm a fix; reopen a closed report |
| Project owner | Minh Tran, Sample Energy Co. | Corp site, `/{locale}/corp` | See the company's projects; answer reports in public; read alerts, commitments and documents; sign a site decision with a reason |
| Site manager | Jiwoo Kim, Sample Energy Co. | Corp site | The same pages; the role is set per project (site manager on Site J1, view only on A Vương 5) |
| Contractor | Lan Nguyen, Sample Build Co. | Corp site | The same pages, only for the project the company works on now (A Vương 5, until 31 Dec 2027) |
| Environmental consultant | Huy Pham, Sample Forest Advisors | Corp site | The same pages, only for the projects the firm advises (for example A Vương 5 and Sông Tranh 5) |
| Moderator | Ha Le, Da Nang moderation team | Staff site, `/{locale}/admin` | Confirm or reject alerts; send alerts; enter field results; close events; accept, reject and close reports; approve documents |
| Ranger | Tuan Ho, Ranger team 3 | Staff site | Listen to clips; enter the field check result (step 6) |
| Administrator | Quang Vo | Staff site | See the staff pages, companies, people and rights; no review action in phase 0 |

Nobody can change a nature score: it comes from public rules. The full matrix is on
[Users and companies](#users-and-companies).

## Pages for everyone

### Landing page

`/{locale}/about` · linked as **About EcoListen** in the resident header.

![Landing page](images/guide/common-about.jpg)

The public introduction: a banner with the title and, on its right, a live mini map of the Da Nang plants; under it
the tagline and one figure per layer of value, each marked Measured, Estimated or Simulated, with a link to the
net-zero page; what EcoListen does (six features, each naming the role it serves and opening where that role
starts); the rare animals the models listen for (the gibbon of Đakrông and the Jeju dolphin, with
credited pictures and the measured model figures, not yet running in the app); an energy project today versus with
EcoListen, one card per stage; the roadmap; what runs in the demo versus what is still design; the data sources and
licences; and the team with their universities. Buttons lead to the map, the report form and sign-in.

### Net zero

`/{locale}/net-zero` · linked as **How we count it** under the landing banner. No account needed.

How EcoListen counts its climate figures, in three steps. **Listen**: the measured gunshot experiment, loudness
threshold against the ResNet18 model (not running in the app yet), as bars and as a table, with the Zenodo dataset.
**Act**: a calculator; pick a machine, how often and how long it is switched off and the grid, and read the energy
saved, the recorder's own use, the net and the CO₂ (Estimated). **Measure**: one sample switch-off, OP-0002, through
the four steps, from the recorder hearing it to the meter reading after (Sample data, Simulated).

### Sign in

`/{locale}/signin`

![Sign-in page with the three groups of sample people](images/guide/common-signin.jpg)

Choose where to go. **I live nearby** opens the resident map without an account. **I build or run a project** lists the
four corp people and opens the corp site. **I check and manage** lists the three staff people and opens the staff site.
The amber notice says that this is a demo sign-in.

## Residents (no account)

The resident site has four tabs: **Map**, **Report an issue**, **Check a report** and **Documents**. It keeps no list of
reports: a resident finds a report again only with its code.

### Map

`/{locale}` · the home page.

![Resident map with the A Vương 5 card open](images/guide/resident-map.jpg)

**What it means.** Every power plant and plan-417 candidate in the region, pinned where research found it. Pins are
coloured by kind (small hydropower, wind, solar); orange pins are resident reports. A solid ring means the pin is on the
plant; a dashed ring means approximate, estimated or commune centre.

**What you can do.**

- Switch region (**Da Nang**, or **Jeju · sample**), search a commune or project, and turn layers on or off.
- Click a pin or a row in the list to open the project card: capacity, expected finish or start of operation, tree cover
  and protected area in the commune, days left for public comments, and **Pin location** with its source.
- From the card: **View details** (project page), **Documents**, or **Report an issue here**.

**What it will not show.** Recorder locations. Animal areas appear only as 0.1° cells, 72 h after a person confirms
them. The legend names the base map in use (Vietmap, OpenStreetMap, or the offline fallback).

On a phone the list comes first and the map below it; **Report an issue** stays at the bottom of the screen. The menu
button at the top right holds the tabs and **About EcoListen**.

![Resident map on a 390 px phone screen](images/guide/resident-map-phone.jpg)

### Project page

`/{locale}/projects/{id}` · for example `/en/projects/a-vuong-5`.

![Project page for A Vương 5](images/guide/resident-project.jpg)

One project for residents:

- **Where the project is now:** survey, public comments, construction, operation. Each stage needs a published
  decision before the next one starts.
- **What we heard here this week:** sounds flagged near the site, shown as "area within about 10 km", with **Checking**
  or **Confirmed**. The block is labelled **Simulated** in the demo.
- **Location and data:** how precise the pin is, its source, and the commune's tree cover and protected area.
- **Work schedule:** working hours, quiet hours (they protect the dawn calls of gibbons), and construction progress.
- **Plans and permits:** public documents of the project; **See all documents** opens the Documents tab.
- **Have your say:** **Write a comment** opens the report form for this project; the corp must answer in public.
- **Reports about this project:** codes, titles and status. Reporter names are never shown.

### Report an issue

`/{locale}/report` · also opened with a project already chosen from a map card or project page.

![Report form filled in, not sent](images/guide/resident-report.jpg)

A report takes about 2 minutes and needs no account. The steps are **What happened**, **Where and when**, **Evidence**
and **Send**:

1. Pick the kind of issue: noise or blasting, water level or flooding, power line danger, forest or animals, landslide
   or cracks, or something else.
2. Choose the project (or "I am not sure"), describe the place, the date and time, a short title and what you saw or
   heard.
3. Optional: pin the place on the map. Use **Use my location**, or tap the map and drag the pin. Only reviewers see the
   pinned place.
4. Optional: add a file (the demo keeps only the file name), and your name and phone or email. **Keep my name private**
   is ticked by default: the corp and the public never see your contact details.
5. Press **Send report**. The page shows a code such as `EL-036-K7Q3`: the report number and a 4-character key. Keep
   the whole code. It is the only way back to the report, and **Follow my report** opens it.

In immediate danger, move away first and call 112.

### Check a report

`/{locale}/check-report` · `?code=` fills in the code, for example `/en/check-report?code=EL-026-H7QK`.

![Report EL-026 opened with its code](images/guide/resident-check-report.jpg)

Enter the full code with its key and press **Find**. The bare number (`EL-026`) opens nothing, so nobody can browse
other people's reports. Two sample codes are offered on the page: `EL-026-H7QK` and `EL-019-W3CX`.

The page shows the timeline (received, checked by a moderator, being fixed by the corp, closed) and the replies from the
moderator and the corp. The resident can:

- write a reply;
- press **It is fixed** when the corp is fixing it, to confirm the fix;
- press **Reopen this report** after it is closed, if the problem comes back.

If someone signed in as staff or corp opens this page, the page does not let them reply as a resident.

### Documents

`/{locale}/documents`

![Plans and documents](images/guide/resident-documents.jpg)

The plan open for comments is at the top: where it applies, what is planned, the last day to comment, and the
construction schedule. **Write a comment** sends a question or a suggestion. Below it is the full list, with a search
box and a project filter. Project documents are **Sample data** with no file behind them. Plan 417/KH-UBND is the real
document, and **Open the PDF on the city portal** opens it. Only documents that a moderator approved appear here.

## Corp site (companies)

Sign in as a corp person, or open `/{locale}/corp`: it opens your company's portfolio.

Every corp address names a scope: `/{locale}/corp/{org}/{region}/{project}`. `{region}` and `{project}` can be `all`.
For example: `/en/corp/sample-energy/all/all` is the whole portfolio, and `/en/corp/sample-energy/da-nang/a-vuong-5/detail`
is one project. A copied address opens the same scope for a colleague with the same access.

The left menu lists nine pages. The bell at the top right does nothing yet in phase 0.

### Company, region and project switcher

![The switcher open over the portfolio](images/guide/corp-switcher.jpg)

The three boxes at the top (**Company › Region › Project**) open one panel with a search box. Pick a company, a region
and a project; the page you are on stays open with the new scope. You see only projects your company is linked to now.

### Portfolio

`/{locale}/corp/{org}/{region}/{project}` · the first page of the corp site.

![Portfolio of Sample Energy Co.](images/guide/corp-portfolio.jpg)

All projects of the company in every region: number of projects, open community reports (accepted by a moderator),
active nature alerts (confirmed by a moderator) and overdue commitments. One map per region (Vietmap draws Vietnam only,
so the Jeju map shows its pin on a plain background), then a table with stage,
reports, alerts, overdue items and the next deadline. **Needs action** keeps only rows with something to do, the stage
filter narrows the list, and **Export CSV** downloads it.

### Project detail

`/{locale}/corp/{org}/{region}/{project}/detail` · needs one project; with `all` the page asks you to choose one.

![Project detail for A Vương 5](images/guide/corp-detail.jpg)

The working page of one project:

- **Construction progress**, **Nature sensitivity** (scored only for plan-417 candidates), **Recorders online**, **Open
  alerts**.
- **Site and recorders:** the protected area is drawn as a zone, never as a point. The recorders are listed with their
  status and battery, without their positions.
- **Do next:** reports to answer, proof to upload, stations to fix, each with its due date.
- **Work rules:** working and quiet hours. Recorders check the quiet hours every day, and a person confirms each breach.
- **Commitments**, **Nature alerts** (the corp sees each step; moderators decide), **Documents** and the companies in the
  project.
- **View public page** opens the resident project page; **Reply to reports** opens Community reports.

### Sensitivity map

`/{locale}/corp/{org}/{region}/{project}/sensitivity`

![Sensitivity map of the 13 Da Nang candidates](images/guide/corp-sensitivity.jpg)

Where building would disturb wildlife most, before a site is chosen. Only the 13 Da Nang small-hydropower candidates of
plan 417 are scored; Jeju has no candidate list. Each candidate has a **sensitivity range** (for example 0.94–1.00), tree
cover, protected area, hydropower already in the commune and days of on-site sound data. The suggestion is **Avoid
first**, **Survey more** or **May proceed with conditions**. Tick up to 4 sites and press **Compare selected**.

The range shows how much the score moves when the weights change. The score helps choose where to listen first. It is
not a permit and not a biodiversity score.

### Compare sites

`/{locale}/corp/{org}/{region}/{project}/compare`

![Four candidate sites side by side](images/guide/corp-compare.jpg)

The same data and the same rules for up to four sites: sensitivity range (lower is better), the share of 20,000 random
weightings that put the site among the 6 most sensitive, capacity, avoided CO₂ per year, protected area, tree cover,
hydropower in the commune, sound data and the data still missing. The blue note names the sites that stay in the top 6
in at least 90 % of the weightings. The amber note gives the formula and its version: not AI, not a biodiversity score.
**Add a site** and the × next to a name change the set; **Send to decision** opens Decision support.

### Decision support

`/{locale}/corp/{org}/{region}/{project}/decision` · the selector at the top right changes the site.

![Decision support for Sông Tranh 5](images/guide/corp-decision.jpg)

"Should we build at this site now?" The rules suggest and explain; people decide and sign.

- **Suggestion** with the rule set and data date.
- **Why:** fixed rules first (not enough sound data **blocks**; a protected area in the commune), then the parts of the
  score, and the avoided CO₂.
- **What would change the suggestion** and the data still missing.
- **Your decision:** **Hold and keep listening**, **Build with conditions** (needs a written reason) or **Do not build
  here**. Write a reason (the button stays grey until you do), then **Sign and send for approval**. The decision goes to
  the review board, and the result goes to the public log.

### Construction control

`/{locale}/corp/{org}/{region}/{project}/construction` · needs one project.

![Construction control for A Vương 5](images/guide/corp-construction.jpg)

Whether work may go on today. The banner says **Work can continue**, or **Work should pause** when a person has
confirmed a wildlife alert. The page also shows the safety zone (about 10 km on land, or a distance around the piling
point at sea), today's timeline (no work, quiet, work), what was heard and at which step it is, and the pause rules. A
pause starts from an alert a person confirms, never from the detector alone. For the Jeju wind farm, piling starts only
after a watch with no dolphin sound.

### Net-zero impact

`/{locale}/corp/{org}/{region}/{project}/impact` · works for one project or a whole portfolio.

What EcoListen changed over the last 30 days, and how sure each number is. Every figure carries a label:
**Measured** (read from a meter, a log or a controlled experiment), **Estimated** (calculated from a published factor or
an assumed power draw) or **Simulated** (made up for the demo). A figure takes the weakest label of its inputs.

- **Three layers of value.** AI efficiency: 96.55 % fewer false alarms and 54.76 % fewer alerts to review, from the
  controlled 167-sample gunshot experiment (ResNet18 against the loudness threshold the app runs today; the model is not
  in the app yet). Digital sustainability: about 99.6 % less audio sent when a station sends only clips, and one CPU core
  for 31 recorders (speed benchmark of 24 December 2026). Operational impact: the net electricity saved, below.
- **Six operational figures.** Avoided unnecessary runtime (operation log), electricity saved (site meter, before and
  after), EcoListen's own energy use (recorders and the server's share), net electricity saved, estimated avoided
  emissions and ecological conflicts resolved (only when the person in charge confirms it).
- **How the numbers add up.** E_net = E_baseline − E_after − E_monitoring, then CO₂ = E_net (kWh) × the region's grid
  factor: 0.6187 kg CO₂/kWh for Vietnam (2024, official letter 11232/BNNMT-BĐKH) and 0.4173 kg CO₂e/kWh for Korea, Jeju
  included (2023 national factor; Jeju has no factor of its own). Where no saving is verified yet, as at Jeju, EcoListen's
  own power makes the net negative, and the page says so.
- **Operational actions.** Each machine heard outside its work window, what a person approved, and the meter check. The
  detector only hears a loud sound; the operation log names the machine (no machine model is trained).

All actions and meter readings are sample data, labelled Simulated, until a site meter and operation log are connected.

### Community reports (corp)

`/{locale}/corp/{org}/{region}/{project}/reports`

![Reports sent to Sample Energy Co.](images/guide/corp-reports.jpg)

Only reports that a moderator accepted and sent to the company, ordered by **Due first** or **Newest first**. Open a
report to read the text, its original language, the messages and the details. The reporter is **Hidden**. Write a
**public reply**, choose its type (**Fixed**, **Need more time**, **Not caused by us**) and press **Send reply**. The
first reply moves the report to "Being fixed". A company replies only on projects it takes part in now. Only a
moderator can close a report, and the resident can reopen it.

### Commitments and files

`/{locale}/corp/{org}/{region}/{project}/commitments`

![Commitments and documents of the selected projects](images/guide/corp-commitments.jpg)

Every promise from the approved assessment and every document the company owes, for the selected scope. Each commitment
shows its project, how it is checked (recorders, photo and moderator, document), when it is due and its status (late,
kept, due soon, percent done). The document list shows version, public or private, and status ("To check" waits for a
moderator). Upload arrives in phase 1.

### Team and access

`/{locale}/corp/{org}/{region}/{project}/team`

![Team and access matrix](images/guide/corp-team.jpg)

Who has which role in which project. One person can have a different role in each project (Jiwoo Kim is view only on
A Vương 5 and site manager on Site J1). The right card lists what a company can never change: nature scores, alerts and
logs, the closing of a report, and recorder and animal locations.

### When a page is outside your scope

![Lan Nguyen opening Sample Energy Co.](images/guide/corp-out-of-scope.jpg)

Access comes from the link between a person, a company and a project. Lan Nguyen (Sample Build Co.) opening a Sample
Energy Co. address gets "You do not belong to this organisation". A company whose role in a project has ended gets
"Your organisation has no role in this project, or its role has ended".

## Staff site (moderators, rangers, administrator)

Sign in as Ha Le, Tuan Ho or Quang Vo. The top bar holds the region (**Da Nang region**) and a code search: type
`AL-0142` to open an event or `EL-026` to open a report. Ten pages sit in the left menu.

### Operations

`/{locale}/admin`

![Operations for the Da Nang region](images/guide/admin-operations.jpg)

What needs a person now: alerts to check (and the oldest wait), reports to check (new or reopened), documents to
approve, and recorders online. The **Work queue** mixes all of them, sorted by urgency, then by time; **Take the next
one** opens the first. **Map of open work** shows where they are. **Start live demo** opens the Live demo page.

### Alert review

`/{locale}/admin/alerts`

![Alert review with AL-0142 selected](images/guide/admin-alerts.jpg)

Every event waiting at step 4, with its urgency. Select one to:

- play the **recorded sound** with its spectrogram. Only the seconds above the threshold are kept. Three sample events
  replay real recordings (a gunshot from Chư Mom Ray, gibbon songs from Đakrông, CC BY 4.0), credited under the
  player;
- read **What the detector measured**: sound measurements, not a biodiversity score;
- decide: **Confirm the alert**, **Ask for more evidence** or **Reject, not a threat**, with an optional note. Your
  name and the time go to the audit log.

**Create a sample event** adds a simulated event; **See how this event is processed** opens the event page.

### Event processing

`/{locale}/admin/events`

![List of events with their step](images/guide/admin-events.jpg)

Every detected sound, from recording to a locked log: code, sound, recorder, time, step and progress. A code opens the
event page.

### Event page: the seven steps

`/{locale}/admin/events/{code}` · for example `/en/admin/events/AL-0142`.

![Event AL-0142 waiting at step 4](images/guide/admin-event-step4.jpg)

The life cycle of one event, as a **Process graph** or as **Steps (7)**, with the recorded sound, the steps so far, the
decision panel for the current step, and the audit log with its hash. "The hash chain is intact" means no entry was
changed.

| Step | Who acts | Buttons | What happens |
|---|---|---|---|
| 1. Sound recorded | automatic | none | A recorder (or the laptop microphone) saves the sound. |
| 2. Detector listens | automatic | none | Each 1-second window is checked against the loudness threshold. |
| 3. Merged | automatic | none | Windows within 2 s become one event. |
| 4. A person checks | moderator | **Confirm the alert** · **Ask for more evidence** · **Reject, not a threat** | Confirm goes to step 5. More evidence stays at step 4. Reject closes the event as a false alarm, kept to improve the detector. |
| 5. Alert sent | moderator | **Send the alert** | Rangers and the corp are told. The public sees it after 72 h, on a 0.1° grid. |
| 6. Field check | ranger (or moderator) | **Found on site** · **Nothing found** · **Unclear: check again** | Found or nothing found goes to step 7. Unclear goes back to step 4. |
| 7. Closed, log locked | moderator | **Close and lock the log** | 100 % done. The log can be read but never changed. |

A closed event shows every step with the person and the time:

![Event AL-0141 closed with its log locked](images/guide/admin-event-closed.jpg)

### Live demo

`/{locale}/admin/live`

![Live demo before listening](images/guide/admin-live.jpg)

The pitch demo: a phone plays a sound, the laptop records it, the detector answers, and a person decides. Press **Start
listening** and allow the microphone. Each 1-second chunk goes to the API; the page shows the live spectrogram, the peak
level, what was heard, the time to answer and the room noise. A sharp sound about 15 dB above the room noise and louder
than −38 dBFS makes an event, listed under "Events from this session". **See the 7 steps** opens it, waiting at step 4.

In a noisy hall, **Noisy hall? Create a sample event** makes a synthetic 3-second bang that runs through steps 1–3 and is
labelled **Simulated**. The notices say it plainly: this shows how the system works, not its accuracy in a real forest.
There is no AI model yet, and the detector is a loudness threshold.

### Community reports (staff)

`/{locale}/admin/reports` · `?code=EL-026` opens one report.

![Moderator view of community reports](images/guide/admin-reports.jpg)

Filters: **All**, **New**, **Waiting for reply**, **Reopened**. For the selected report:

- the text, project, evidence and messages; **Send** writes to the resident and the corp;
- **Checks** from fixed rules, not AI: type, reply due date, possible duplicate, joined report;
- **Reporter:** contact details and the pinned place stay hidden until a moderator presses **Show contact details and
  pinned place**. That press is written to the audit log, and the resident sees that it happened;
- **Decision:** **Accept and send to the corp**, **Join with** a similar report, **Reject with a reason** (the reason is
  shown to the resident) or **Close the report**. Only a moderator can do these.

### Document approval

`/{locale}/admin/documents`

![Document approval with its checklist](images/guide/admin-documents.jpg)

Every plan is checked before it becomes public. A person ticks each line of the checklist: a summary in plain words in
three languages, working hours that match the permit, no exact animal or recorder locations, all questions answered.
**Approve and publish** works only when every line is ticked; the published version stays in the public log. **Send back
with notes** returns it to the company.

### Field campaigns

`/{locale}/admin/campaigns`

![Field campaign started from report EL-026](images/guide/admin-campaigns.jpg)

Turns checked reports into work on the ground: tasks with an owner, a date and a status (done, now, next). The campaign
on screen is **Sample data**. New campaigns and task editing arrive in phase 1.

### Devices and models

`/{locale}/admin/devices`

![Recorders and AI model slots](images/guide/admin-devices.jpg)

Recorders with project, battery, last upload, detector and status (online, offline, low battery). Exact positions are
kept off every screen. The **AI models** table lists the three ONNX slots (gunshot, gibbon, dolphin): none is delivered,
so every recorder uses the loudness threshold. A model can send alerts only after a local check and an approval.

### Users and companies

`/{locale}/admin/users`

![Companies, rights matrix and sample people](images/guide/admin-users.jpg)

Companies and organisations (type, regions, projects, people, verified or to verify), the **Who can do what** matrix as
the API checks it, and the sample people used by the demo sign-in.

### Audit log

`/{locale}/admin/audit`

![Audit log with the hash chain check](images/guide/admin-audit.jpg)

Every action, with a person and a time; nobody can edit it. The banner checks the hash chain over all entries. Search by
person, code or action, filter by type (sound events, reports, documents, decisions), and **Export CSV**. The **Public
log** column marks what the public log shows. Personal details are never copied to the public log.

### What a ranger sees

A ranger uses the same staff site. Tuan Ho can open events and play their clips, but cannot decide at step 4:

![Ranger view of the step-4 decision](images/guide/ranger-event-step4.jpg)

The ranger acts at step 6: **Found on site**, **Nothing found** or **Unclear: check again**.

### What an administrator sees

Quang Vo opens the same pages to follow the work and see people, companies and recorders. In phase 0 the
administrator takes no review action: see the matrix on [Users and companies](#users-and-companies).

## Two journeys across actors

Both journeys change the demo data. Reset it afterwards with
`wsl docker compose run --rm api python -m ecolisten_api.seed --reset`.

**A sound becomes a confirmed alert**

1. Moderator Ha Le: [Live demo](#live-demo), **Start listening**, play a sharp sound (or **Create a sample event**).
2. Ha Le: **See the 7 steps**, play the clip, **Confirm the alert** (step 4 → 5), then **Send the alert** (step 5 → 6).
3. Corp Minh Tran: [Project detail](#project-detail) and [Construction control](#construction-control) show the alert
   and its step.
4. Ranger Tuan Ho: open the event and choose **Found on site** (step 6 → 7).
5. Ha Le: **Close and lock the log**. The [Audit log](#audit-log) shows every step with a name, a time and a hash.

**A resident report is answered**

1. Resident: [Report an issue](#report-an-issue), send it, keep the code `EL-0xx-XXXX`.
2. Moderator Ha Le: [Community reports (staff)](#community-reports-staff), **Accept and send to the corp**.
3. Corp Minh Tran: [Community reports (corp)](#community-reports-corp), choose **Fixed** and **Send reply**.
4. Resident: [Check a report](#check-a-report) with the code, read the reply, then **It is fixed**.
5. Ha Le: **Close the report**. If the problem comes back, the resident presses **Reopen this report**.

## Button labels in vi, en and ko

| English | Tiếng Việt | 한국어 |
|---|---|---|
| Sign in | Đăng nhập | 로그인 |
| Map | Bản đồ | 지도 |
| Report an issue | Báo sự cố | 문제 신고 |
| Check a report | Kiểm tra báo cáo | 신고 확인 |
| Documents | Tài liệu | 문서 |
| About EcoListen | Giới thiệu EcoListen | EcoListen 소개 |
| Send report | Gửi báo cáo | 신고 보내기 |
| Follow my report | Theo dõi báo cáo | 내 신고 확인 |
| It is fixed | Đã khắc phục | 해결됨 |
| Reopen this report | Mở lại báo cáo | 신고 재개 |
| Portfolio | Danh mục dự án | 포트폴리오 |
| Project detail | Chi tiết dự án | 사업 상세 |
| Sensitivity map | Bản đồ độ nhạy | 민감도 지도 |
| Compare sites | So sánh địa điểm | 부지 비교 |
| Decision support | Hỗ trợ quyết định | 의사결정 지원 |
| Construction control | Kiểm soát thi công | 공사 관리 |
| Community reports | Phản ánh của cộng đồng | 주민 신고 |
| Commitments and files | Cam kết và hồ sơ | 약속과 문서 |
| Team and access | Nhóm và quyền truy cập | 팀과 접근 권한 |
| Send reply | Gửi trả lời | 답변 보내기 |
| Sign and send for approval | Ký và gửi duyệt | 서명하고 승인 요청 |
| Operations | Điều hành | 운영 현황 |
| Alert review | Duyệt cảnh báo | 경보 검토 |
| Event processing | Xử lý sự kiện | 이벤트 처리 |
| Live demo | Demo trực tiếp | 실시간 데모 |
| Document approval | Duyệt tài liệu | 문서 승인 |
| Field campaigns | Đợt kiểm tra thực địa | 현장 조사 |
| Devices and models | Thiết bị và mô hình | 장비와 모델 |
| Users and companies | Người dùng và công ty | 사용자와 회사 |
| Audit log | Nhật ký kiểm toán | 감사 기록 |
| Start listening | Bắt đầu nghe | 듣기 시작 |
| Noisy hall? Create a sample event | Phòng ồn? Tạo sự kiện mẫu | 시끄러운 장소라면? 예시 이벤트 만들기 |
| See the 7 steps | Xem 7 bước | 7단계 보기 |
| Confirm the alert | Xác nhận cảnh báo | 경보 확인 |
| Ask for more evidence | Yêu cầu thêm bằng chứng | 추가 증거 요청 |
| Reject, not a threat | Loại, không phải mối đe dọa | 기각, 위협 아님 |
| Send the alert | Gửi cảnh báo | 경보 발송 |
| Found on site | Đã thấy tại hiện trường | 현장에서 확인 |
| Nothing found | Không thấy gì | 발견 못 함 |
| Unclear: check again | Chưa rõ: kiểm tra lại | 불분명: 다시 확인 |
| Close and lock the log | Đóng và khóa nhật ký | 종결하고 기록 잠금 |
| Accept and send to the corp | Nhận và chuyển cho chủ đầu tư | 접수 후 사업자에게 전달 |
| Reject with a reason | Từ chối kèm lý do | 사유와 함께 반려 |
| Close the report | Đóng phản ánh | 신고 종결 |
| Show contact details and pinned place | Xem liên hệ và vị trí được ghim | 연락처와 표시한 위치 보기 |
| Approve and publish | Duyệt và công bố | 승인 후 공개 |
| Send back with notes | Gửi lại kèm ghi chú | 메모와 함께 반려 |
| Sample data | Dữ liệu mẫu | 예시 데이터 |
| Simulated | Mô phỏng | 모의 |

## Recapturing the screenshots

The pictures come from [frontend/web/scripts/capture-guide.mjs](../frontend/web/scripts/capture-guide.mjs). It drives the
installed Google Chrome through `playwright-core`, so no browser download is needed. It is read-only: it opens a map
card and the switcher and fills the report form without sending it, so the demo data does not change.

```bash
wsl docker compose --profile web up -d --build
wsl docker compose run --rm api python -m ecolisten_api.seed --reset   # same data as the pictures
cd frontend/web
node scripts/capture-guide.mjs                  # all 32 pictures into docs/images/guide/
node scripts/capture-guide.mjs --only corp-     # only the corp pictures
node scripts/capture-guide.mjs --browser msedge # Edge instead of Chrome
```

A picture fails, and the old file is kept, when the page shows an error box (for example while the API restarts).
`npm test` checks that this guide names every page of the app and that every picture it links exists.
