# Adreco CRM

Internal sales CRM for Adreco Engineering Pvt Ltd — leads, follow-ups, the Sales → Design/Engineering →
Accounts → Installation → Service handoff pipeline, per-lead documents, tasks, and admin reporting.

Stack: Next.js (App Router, TypeScript) · PostgreSQL + Prisma · Auth.js (Credentials) · AWS S3 for
documents · Tailwind CSS.

## Local setup

You need a PostgreSQL instance to run this. Easiest path is Docker:

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) if you don't have it.
2. Copy the env file and fill in secrets as needed:
   ```bash
   cp .env.example .env
   ```
   A working `AUTH_SECRET` and `DATABASE_URL` are enough to run this locally — AWS/SMTP values aren't
   needed until later phases (documents, email digest).
3. Start Postgres:
   ```bash
   npm run db:up
   ```
4. Apply the schema and seed demo users:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
   This creates one demo login per role (`admin@adreco.in`, `sales@adreco.in`, `design@adreco.in`,
   `accounts@adreco.in`, `installation@adreco.in`, `service@adreco.in`), all sharing one well-known
   demo password (see `prisma/seed.ts`). They are for local development only: seeding with
   `SEED_MODE=production` (or `NODE_ENV=production`) creates a single administrator instead, using a
   password you supply — see [DEPLOYMENT.md](./DEPLOYMENT.md).

   To show the CRM to someone, seed a separate database with dummy data: set `SEED_MODE=demo` and
   `SEED_DEMO_PASSWORD` (12 or more characters, with a letter and a number) before `npm run db:seed`. You get the
   six accounts on that password, six `DEMO-` products and 40 made-up prospects laid out like a sales team's sheet,
   dated relative to the day you seed.
5. Run the app:
   ```bash
   npm run dev
   ```
   Visit http://localhost:3000/login.

No Docker? Point `DATABASE_URL` in `.env` at any PostgreSQL 14+ instance instead (local install, or a
free-tier hosted one) and skip `npm run db:up`. The database must use UTF-8: the Windows installer's
default is not, and a database like that cannot save ₹, emoji or Hindi text (logging a WhatsApp message
on a lead fails). Create it with `CREATE DATABASE adreco_crm ENCODING 'UTF8' TEMPLATE template0;`.

## Other useful commands

- `npm run db:studio` — Prisma Studio, a GUI to browse/edit the database.
- `npm run build` — production build.
- `npm run lint` — ESLint.
- `npm test` — unit tests (Vitest) for RBAC and validation logic that don't need a database. Full
  end-to-end tests (login, lead conversion → department handoff, RBAC boundaries against real data)
  are the next step once a database is available to run them against.

## Follow-up & task email digest

`POST /api/cron/digest` checks every active user for overdue/due-today follow-ups (sales reps) and
tasks (everyone), and emails a summary via SMTP. It's a plain route, not an in-process scheduler, so
it survives app restarts/deploys — trigger it once a day with an OS-level cron job on the server:

```bash
curl -X POST https://crm.adreco.in/api/cron/digest -H "x-cron-secret: $CRON_SECRET"
```

Requires `SMTP_HOST`/`SMTP_USER`/`SMTP_PASSWORD` and `CRON_SECRET` set in `.env`. If SMTP isn't
configured, the route just skips sending for each user rather than failing.

The same run also sends the administrators their **daily update**: what each person did the day before (from the
activity record and the team chat), who did nothing, and what is overdue, by email and, when the company's WhatsApp
Business API is set up and an administrator has saved a number under Settings, as a WhatsApp message. Each
administrator has an on/off switch for it under Settings, so it can go to the people who should read it and not to
everyone with an admin login. The dashboard shows the same thing live (*Team today*, and *Team activity* for today,
yesterday and the last 7 days).

## Where things stand

See `prisma/schema.prisma` for the full data model and the project's build plan for the phase
breakdown. Built so far: Phase 1 (Foundation), Phase 2 (Sales core — leads, follow-ups, dashboard),
Phase 3 (Department workflow — conversion handoff, department queues, lead timeline), Phase 4
(Documents — S3 upload/download, per-stage required-document checklist), Phase 5 (Admin panel — user
management, task assignment, reporting), and Phase 6 (Notifications — due/overdue dashboard widgets,
email digest route), and the customer-lifecycle modules — **Site Surveys**, **Quotations**,
**Sales orders** (convert an accepted quote, dispatch with serial numbers), **Installations**
(job checklist and customer sign-off), **Commissioning** (pass/fail checks that start the warranty),
**Products** and **Serial numbers** (a catalog and a per-machine trail), **Service tickets** (SLA,
technician view, spare parts that deduct stock), **Warranty** (expiry tracking and claims),
**AMC contracts** (scheduled visits and 60/30/7-day renewals), **Dealers** (targets, stock, sourced
leads) and **Settings** (company profile, SLAs and the editable pick-lists).

Who sees what is defined in one place, `MODULE_ACCESS` in `src/lib/rbac.ts`. Sales reps only see
records for leads assigned to them.

Day-to-day tools: a **global search** across customers, quotations, orders, serial numbers, tickets,
products and dealers (it only returns what the signed-in role may open); **lead import and export**
from Excel or CSV, with a check-before-import step and duplicate detection by phone or email (the
importer reads a sales team's own prospect sheet: rows without a serial number become extra contacts
of the prospect above, a role in brackets after a name is kept, two people typed into one cell become two
contacts, and the remarks, next follow-up date
and quote notes become the lead's first follow-up); **people on a project** (owner, site in-charge,
contractor… each with a role, phone and WhatsApp link) alongside project stage, referral and
competitor fields; a **duplicate
warning** when a lead is created twice; and a printable, branded **quotation** (Print / Save as PDF)
with the amount in words.

**A machine's specification sheet:** each product's page has a *Specification sheet* card that keeps one PDF or picture,
the technical sheet of that machine. A new file replaces the one before; removing it asks first. Whoever may manage products
may add, replace or remove it, and everyone who may open the product can see it. A line made from a catalog product
remembers the product, and Print / Save as PDF puts the sheet of each machine on the quotation after it, once for each
machine and in the order of the lines, followed by the quotation's own extra sheets (below). The quotation page lists its
machines and says which of them have a sheet. A machine that has a sheet does not repeat its specification under its line on
the quotation, because the sheet carries it; a machine without one keeps the specification worked out from its details (see
below). Removing a machine from the catalog keeps the line as it was quoted but the sheet no longer follows it; switching a
machine off does not stop its old quotations from printing the sheet. Sheets are kept in the file storage (S3) like the other
photos and files.

**The line a machine makes on a quotation:** a heat pump's line is worded the way the company words it, with the figures
taken from the machine: *Supply of Hot Water Air source heat pump, Hot water system with microprocessor controller along with
necessary accessories – Output: 47 kW, Input: 11 kW, working Temperature -7°C to 43°C* (the heating capacity, the input
power and the operating range of the product page; a figure that is missing is left out). A product's *Line on a quotation*
box replaces it with the company's own wording for that machine, over as many lines as needed (for a machine that heats and
cools, say); leave it empty for the standard line. The standard line is about a hot water heat pump, so a spare part, a
swimming pool heat pump (its category or name says *pool*) and a machine with no heating capacity have none: they are named
by their name and model code unless a line was written for them. A machine that heats and cools (its category or name says
*heating and cooling* or *reversible*, or its category is *Heat Pump Central Heating System*) gets the company's other wording,
the one in its space heating quotation: *Supply of Air source heat pump, Heating and Cooling system with microprocessor
controller along with necessary accessories – Output: 88 kW, Input: 20.95 kW, working Temperature -7°C to 43°C*. A domestic
or EVI machine gets the hot water line too, with its own figures, until the company sends its wording for it; that wording can
be written on the product, in *Line on a quotation*.
In *Add a heat pump by its capacity* a word may follow the capacity to choose between machines of one size: *37* offers the
two 37 kW machines, *37 EVI* picks the EVI one (the words are looked for in the name, model code, series and category); when
no machine of that size has the word, the machines of that size are offered.

**Extra sheets on a quotation:** on the quotation page, *Extra sheets* takes any other PDF or picture, such as a drawing or
a brochure (up to 10 sheets, 25 MB each). They are printed after the machines' specification sheets, in the order they were
added, so Print / Save as PDF gives one document; the print page has a switch for the machines' sheets and another for the
extra sheets. Whoever may edit the quotation may add and remove sheets, until it becomes a sales order.

**The company's commercial heat pumps are in the catalog from the start, with every row of their sheets:** the nine
commercial machines (10.2, 18, 23, 37, 47, 71, 88, 102 and 172 kW) are put in the product catalog by a database migration
(`prisma/migrations/20261212100100_seed_commercial_machines`; the same data is in `src/lib/builtin-machines.ts`, and a test
keeps the two equal), so nobody has to pick their PDFs or approve anything. Each machine keeps *every row* of its technical
sheet in its *Full specification* (`Product.specification`, one *Label: value* to a line, in the order of the sheet: heating
capacity, power input, COP, power supply, compressor and its quantity, fan type and quantity, heat exchanger, refrigerant and
its control, defrosting, water flow and connection, sound level, maximum water temperature, outdoor operating limit, degree of
protection, net weight and the length, width and height; the 23 kW sheet's hot water output and the 18 and 23 kW sheets' test
condition too). A blank cell on a sheet has no row: the 102 kW sheet leaves the net weight empty, so that machine has none
until somebody types it on its edit page. Typing a machine's capacity in *Add a heat pump by its capacity* (or picking it from
the catalog list) puts its standard line and *all* of its rows under the line on the quotation, with its warranty; they are
the quotation's own copy, so any row can be taken out or changed there, and they print under the line (long lists in two
columns). A machine that also has a sheet file (a PDF an administrator put on its product page) prints that sheet after the
quotation instead and does not repeat the rows under its line. The product page shows the rows in a *Full specification* card,
and the edit page has a *Full specification* box for them, also for a machine made by hand; empty, the machine falls back to the
specification worked out from its capacity, input power and the other details. Only the 10.2, 18 and 23 kW sheets print a
model code (*ARC/PW/C/10.2*, */18*, */23*); a code is required and unique, so the other six follow the same pattern (*ARC/PW/C/37*
and so on) and can be changed on the machine's edit page. The machines come with no price (type it on the quotation line, or
on the product), two years' warranty and no stock. The migration only adds what the catalog does not have: a machine is made
only when no product has its model code, none has its name, and none of its category and capacity is there already; a machine
that is there already with the same category and capacity and no specification gets the rows of its sheet, and nothing else on
it is changed. Running it again changes nothing.

**A quotation's lines keep their place:** each line is saved with its place on the quotation (`QuotationItem.position`, the first
line being 0), and every page and action that reads the lines (the quotation page, its print copy, the edit form, the sales
order made from it, the lead's e-mail text) asks for them in that order. Until then the order was only the order in which the
database happened to give the rows back, which is the order they were made while the table is small, but can change once rows
have been deleted (editing a quotation deletes its lines and makes them again) and the space used again; a machine's line with
all its rows is a big row, which makes that likely. The migration `20261212100400_quotation_item_position` numbers the lines
already saved in the order of their ids (which are made in sequence), each quotation on its own.

**The five EVI heat pumps are built in the same way:** 36, 53, 86, 108 and 172 kW (`prisma/migrations/20261212100200_seed_evi_machines`,
the same data in `src/lib/builtin-machines.ts`), each with the 22 rows of its sheet (the refrigerant with its charge, for
example *R410A/7000g*2*, and an outdoor limit of -25°C to 43°C, which is what makes them EVI machines). Their sheets print no
model code, so they are called *EVI-36*, *EVI-53* and so on (a code is required and unique; change it on the machine's edit
page). Typing *172* now offers two machines, the commercial and the EVI one; *172 EVI* picks the EVI one. The same rules as for the
commercial machines apply (nothing replaced, nothing doubled, no price, two years' warranty), and a machine's own wording on a
quotation is the standard line with its own figures and working temperature until the company sends wording for EVI machines.

**Adding a heat pump, a tank or a pipe step by step (the company's "For CRM" sheet):** on the quotation form, *Add step by step*
takes one choice after another, in the order of the sheet. *Heat pump*: the type (Domestic, Commercial, EVI, Swimming Pool,
R 290) and then a capacity from that type's list. A machine of the catalog that is that type and size (a size on the list may be
up to 0.3 kW from the machine's own, so the list's 10 kW is the machine whose sheet says 10.2) is put on the quotation as when
it is picked from the catalog: its standard line, every row of its sheet, its warranty and its points. A size the catalog has no
machine for yet (the sheet lists sizes whose own sheets have not come: EVI 10 and 18 kW, the domestic and swimming pool sizes,
R 290) makes a line with the standard wording and the size, or only the name for a swimming pool heat pump, with no rows, and the
page says so. *Tank*: the material (MOC), the thickness (mm), the capacity (litres), the insulation, where two or three can be
chosen together, and the cladding. *Pipe*: the material, the diameter Ø (mm), the insulation (two or three together), the cladding
and the make. The material comes first and the other steps open once it is chosen; a tank or a pipe makes one line, *Tank – SS 304,
2000 litres* or *Pipe – CPVC, Ø 65 mm*, with the choices under it as rows (*MOC*, *Thickness*, *Capacity*, *Insulation*,
*Cladding*; *MOC*, *Dia Ø*, *Insulation*, *Cladding*, *Make*), which can be changed like any specification, and its price is typed on
the line. A figure typed alone gets its unit (*3* is *3 mm*, *2000* is *2000 litres*); anything with words in it is kept as typed.
The lists are the sheet's, saved by the migration `20261212100300_seed_selection_options` as ordinary *Pick-lists* under Settings
(*Domestic heat pump capacities (kW)*, *Tank materials (MOC)*, *Tank insulation*, *Pipe makes* and so on), so the company can add,
hide or delete a value itself; a capacity added there must be a number of kW, and one added for a type is offered in the picker
(and a machine added to the catalog is offered even when it is not on the list). A list with nothing in it turns its step into a box
to type in. The picker is on the edit page of a saved quotation too, and *Add a heat pump by its capacity* (typing 37 or 37 EVI)
stays as a shortcut.

**Two kinds of quotation (the company's "Water Heating System CRM" sheet and sample quotation):** the first choice on a quotation
is its kind, *Water Heating System* or *Space Heating System* (saved on the quotation, `Quotation.systemType`; every quotation made
before it is a water heating one). The kind decides what the picker offers and which Note a new quotation starts with: a water
heating quotation gets the four Note points of the sample quotation (no plumbing line for the fan coil units), a space heating
one the five of the standard terms; points the person changed are not replaced when the kind is changed, and a title that ends
in *(Water Heating System)* or *(Space Heating System)* follows the choice.

A **water heating** quotation offers, besides the heat pump, one line for each of the sample quotation's: *Tank* (MS, SS 304 or
SS 316, the thickness of the dish and of the shell, test pressure 1 to 10 kg/cm2, capacity in liters, insulation, cladding; the manhole
450 mm and the port 100 mm are the same on every tank; an MS tank is with 2-Layer Epoxy; the line says "6 mm Dish and 5 mm Shell", "4 Kg/ Cm2" and "50 mm Rockwool and 0.46 mm Aluminum cladding" as the sample does, LRB being the rockwool), *Control panel* (the same words on every
quotation, the parts make starting at L&T), *Circulation pump* (make, then for Grundfos a model, which fills the flow and the head
in, both still editable), *Return line pump* (make, flow, head; its automation is in the line), *Plumbing* (CPVC between the heat
pump and the tank only, the make from a list), *Pressure pump* (the hydro pneumatic system: make, how many pumps work and stand by,
flow, head, motor, pressure vessel, header type, pressure switch and or transmitter, VFD or fixed speed), *Tank accessories* (with
the number of 6 kW back up heaters, 1 to 6), *Heat pump accessories* and *Installation* (the charges for installing, testing,
commissioning and supervision). There is no pipe line on a water heating quotation. Each makes one line in the sample
quotation's words (`src/lib/water-heating.ts`), which can be changed by hand on the quotation. The lines stand in the order of
the sample quotation whatever order they were added in (the heat pumps, the tanks, the panel, the pumps, the plumbing, the
pressure pump, the accessories, the installation charges; a line typed by hand stays with the line before it), and a new water
heating quotation starts with the four lines every one has, in the sample's words: the control panel, the plumbing, the accessories of
the heat pump and the circulation pump, and the installation charges (each can be changed or taken off like any line). The lists are saved as Settings pick-lists by the migration
`20261214100300_seed_water_heating_options` (*Water heating tank materials (MOC)*, *Tank test pressures*, *Pump makes*,
*Circulation pump models (with flow and head)*, written like `CM 10-1: 10000 LPH @ 13.6 meter`, and the pressure pump's choices),
and the machines of the sheets (domestic 5, 7 and 10 kW, EVI 10 kW) are in the catalog from the migration
`20261214100000_seed_domestic_and_evi_10_machines`. The heat pump of a quotation brings every row of its sheet under its line, but no warranty row (the warranty is in the terms), and a
water heating quotation has the client's earthing point (*Earthing for safety of equipment*) after its Note. A **space heating** quotation offers a heat pump, a tank and a pipe, as
before; its fan coil units, pumps and the rest wait for the company's sheet.

**Adding machines from their specification sheets:** the nine commercial machines and the five EVI machines above need no sheet to be read. For the sheets of other
machines (domestic, EVI, and so on) the product catalog has *Add from specification sheets* (for whoever may
manage products), which takes several PDF sheets at once. The browser reads each sheet itself (the file is not sent anywhere for
this) and fills in a machine: its name from the kind of machine and the size in the title (*Commercial Heat Pump 37 kW*,
*EVI Heat Pump 37 kW*), the model code when the title has one in brackets (*ARC/PW/C/18*), the heating capacity, input power,
COP, refrigerant, compressor and how many, heat exchanger and operating range, and every row of the table in the *Full
specification* (a row nobody taught the reader about is named in a warning instead of being dropped). The list is shown for looking over before anything is
saved: every box can be changed; a sheet can be left out, or put on a machine already in the catalog instead (it replaces
that machine's sheet and leaves its details alone), and a sheet whose machine seems to be there already says so. A figure the
PDF broke (*1 8* for 18) is put right, checked against the capacity and the COP, and flagged for a look. A model code the sheet
does not carry has to be typed; *Use the code pattern ARC/PW/C/<kW>* fills the blank ones of commercial machines in the
pattern of the sheets that have a code, and nothing is made up otherwise. Pressing the button makes the machines (with the
standard two-year warranty and no stock) and puts each sheet on its machine; a sheet that fails to upload can be tried again
without making its machine twice. The reading is in `src/lib/spec-sheet-import.ts`.

**A title line, and a quotation without prices:** a quotation can have a *Title line*, printed centred above the items.
*Suggest from the machines* makes it from the heat pumps on the quotation in the company's words, *Commercial Offer – 47 kW &
37 kW Heat Pump – (Water Heating System)* (*Offer* when a machine on it is not a commercial one, *(Heating and Cooling System)*
when every machine heats and cools; each machine is called by the size in its name), and it can be changed or left empty.
*Print this quotation without prices* makes the printed copy list the items only, as a scope of supply: the Sl No. and
Description columns (and Qty when a line is for more than one), with no unit prices, amounts, totals or amount in words; the
notes, terms, bank details and the machines' sheets still print. The prices stay on the quotation in the CRM, and switching
the box off prints them again.

**The company's terms are on every new quotation from the day this is deployed:** a database migration
(`prisma/migrations/20261211090100_seed_standard_points`) saves Adreco's own Terms and Conditions, the suggested points
above (the Note and 16 headings with 28 points), as the company's standard points, so nobody has to press *Fill with
suggested points* and *Save* first. It does this only while the company has no standard points of its own (never saved,
emptied, or only blanks): points an administrator has saved under Settings are left exactly as they are, and a company profile
that has an address, logo and bank details keeps them. A quotation still keeps its own copy, so each point can be removed or
changed on that quotation, and the administrator can change the standard list at any time under Settings.

**The standard warranty:** a new product starts with 24 months, the two years the company's terms promise; a product that
already exists keeps the period it has. A machine installed before the CRM whose model has no period of its own is counted as
two years as well.

**Standard points and specifications on a quotation:** under Settings, *Standard quotation points* holds the terms and
conditions that every new quotation starts with. On the quotation form they are a numbered list of points: change any of
them, remove the ones that do not apply, or add your own. A row can also be a heading (for example *Payment*, with the
heading button on the row or *Add a heading*): a heading is not a point, so it is printed in bold without a number, and
the points under it are numbered from 1 again. Headings are kept in the text as a line that starts with `# `. The
quotation keeps its own copy, so changing the standard list
later does not change quotations already made, and *Reset to the standard points* puts them back. When a machine is picked
from the product catalog and it has no specification sheet file, its specification is filled in under its description: all
the rows of its *Full specification* when it has them (every row of its technical sheet) and its warranty, otherwise the
details kept on the product (capacity in kW, input power, COP, refrigerant, compressor, heat exchanger, operating range and
warranty). It can be changed or cleared for that quotation, and it prints under the description.

**A machine's own points, and pasting a document:** each product has *Points on a quotation* (on its edit page, the same
list of points and headings). When the machine is put on a quotation, by the catalog list or by typing its capacity in
*Add a heat pump by its capacity* (for example 37; several machines of one capacity are offered to choose from), those
points are added to the quotation's points, after the standard ones and under a heading with the machine's name unless
they start with a heading of their own; putting the same machine on twice does not add them twice. Pasting several lines
from a document into any points list (a quotation, Settings, a product) picks out the headings: a line that ends with a
colon, a line in capitals, a short title such as *Payment* or *Terms and Conditions* with something after it, or a bold
line when the document's formatting came with the paste (Word, Google Docs, web pages). The other lines become points with
their numbers and bullets taken off, and a note says how many of each; the H button on a row turns a wrong guess round.
A quotation or the standard list can have up to 100 points and 30 headings. A numbered title with lines marked another way under it
(*1. Payment Terms* with *a) 50% advance* below) and a line with indented, marked lines under it (a nested list) are taken for
headings too.

The capacity is the *Heating capacity (kW)* on the product page or, when that is empty, the kW the machine's name or model code
states; a machine is also found by the size its name states, so *Commercial Heat Pump 23 kW* whose sheet says 23.3 kW is found
by typing 23 or 23.3. When a machine goes on a quotation a note says whether its points were added or it has none saved yet. An administrator
can also press *Save these as the standard points* on a quotation (new, or being changed): the points on the form become the ones
every new quotation starts with, so a list typed or pasted once does not have to be typed again; other users are told where an
administrator can do this.

**Suggested points to start from:** nobody has to type a whole set of terms. Under Settings, *Standard quotation points* has a
*Fill with suggested points* button that loads the Note that closes Adreco's quotations (what the client takes care of:
unloading and placing, transport, civil work, the plumbing line for fan coil units, and the installation engineers' stay and
food) and Adreco's standard Terms and Conditions into the list, heading by heading as in the company's documents: payment
terms, advance payment and payment delay, validity, response time, resolution time, delivery
terms, force majeure, legal jurisdiction, warranty terms, AMC terms, water hardness, the T&C acceptance clause, the
installation, testing and commissioning visit, then the scope of work for the client and Adreco's own scope of work. A
product's *Points on a quotation* has the same button: it fills in the notes that belong to that machine alone (the load its
electrical supply is sized for, and how to read its performance) with the capacity, input power and COP typed on the same
form; what the client provides at the site is already in the standard points. Under Settings, *Points for each heat pump*
gives every machine that has no points of its own that set in one click (machines that have points, and spare parts, are left
alone), and on a quotation an administrator can load the terms while the company has no standard points yet. Loading only
fills the box: the points are read, changed if the terms have changed since, and saved, and from then on they are the
company's own points, changed in the same places as any others. Nothing reaches a quotation until it is saved as the
standard points (the one exception is the company's own terms, seeded once on deployment: see below). The suggested points are the text of the company's Terms and Conditions document word for word (one point for each of its
paragraphs and numbered items, the one word "Contactor" put right where the document says "Contractor" beside an MCB), after the
Note in the words of the company's own quotation; they are kept in `src/lib/starter-points.ts`. Pasting the whole document
into a box (from Word, or from a PDF whose lines are cut at the edge of the page) gives the same headings and points: a
numbered title with its paragraph under it, a title that leads a numbered list, a number run into its words ("8.Legal
Jurisdiction") and a numbered item's second paragraph are read as the document means them (its title line comes in as a
heading with nothing under it, which one click removes), and a line cut at the edge of the page is put back with the rest of its
paragraph when it goes on in lower case or stops on a word that needs another after it. A heading with a single point under it prints that point as a plain
paragraph, as the document does; the items table on a printed quotation heads its first column *Sl No.*

**Where a lead is, and what it is worth:** a lead keeps the address that came with the enquiry and, separately, the
*exact site address*, which is edited under *Site location* on the lead page (new installation jobs and sales orders start
from it). It also has a *state* (one of the Indian states and union territories) and a *city*, and the leads page can be
filtered by either; the export follows the filter. The price shown for a lead is the exact price of its quotation once
there is one, and the estimated budget only until then. The *next follow-up date* of a lead cannot be a day that has
already passed (the Indian calendar day counts as today).

**Machines installed before the CRM:** under Warranty, *Add existing installation* records one customer's machines
(model, capacity in kW, how many, installation date, the warranty period and, if there is one, the AMC with its yearly
charge), and *Import from Excel* does a whole list: the file is checked first and only then imported, hotels of one group
in different cities stay separate customers, and importing the same file twice adds nothing. Serial numbers are
optional (a reference number is generated). Such customers are listed under Leads, Existing customers, and are left out
of the sales pipeline, dashboard and reports. A machine (*Edit machine*) and an AMC contract (*Edit contract*) can be
corrected afterwards; a machine that came through a sales order keeps its model and customer locked. The warranty and
AMC pages search by customer, city, model or group name.

**On a phone:** the CRM works in the browser of an iPhone or an Android phone: lists turn into one card per row, boxes
are sized so an iPhone does not zoom in, buttons are touch-sized and the layout keeps clear of the notch. It can be added
to the home screen so it opens full screen with its own icon (iPhone: Share, then Add to Home Screen; Android Chrome:
Install app).

**Team chat and email:** employees talk to each other inside the CRM with the same sign-in (private messages, a
channel for everyone and one for each department, and a discussion on every lead that only the people who can open
that lead can see). Administrators can read every conversation, private ones included; everyone is told so on screen,
an administrator opening a private conversation is recorded, and messages cannot be edited or deleted. Employees email
a lead's contacts from the lead page; the email goes out from the company's address with the employee's name and
signature (replies reach the employee), files from the lead's documents can be attached, and every email is kept on the
lead and added to its follow-up history. Chat needs no setup; email and the WhatsApp update are set up in
[DEPLOYMENT.md](./DEPLOYMENT.md), section 5.

Accounts and security: failed sign-ins lock an account (and a network address) for 15 minutes;
deactivating a user or changing their role takes effect within about a minute, not when their login
expires; accounts created or reset by an administrator must choose their own password at first
sign-in (users change it themselves under their name menu → Change password); the public enquiry
webhook refuses every call until `ZOHO_WEBHOOK_SECRET` is set.

> The lifecycle modules are in the `lifecycle_modules` migration, which also loads the default
> pick-lists, SLA targets and company profile. Apply it with `npx prisma migrate dev` (local) or
> `npm run db:migrate:deploy` (deployed).

## Deployment (AWS)

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the full runbook: a single-server starter setup and a
high-availability one (containers on ECS Fargate behind an Application Load Balancer, RDS PostgreSQL, S3 for
documents), the environment variables, first-deploy steps and a security checklist. The `Dockerfile`
builds the production image (and a one-off `migrator` image for database changes), and
`.github/workflows/ci.yml` runs the checks and a container smoke test on every push. Nothing is
provisioned yet — this repo is ready for it when you are. `deploy/aws/adreco-crm-ha.yaml` is the
CloudFormation template for the high-availability setup, and `.github/workflows/deploy.yml` is the
manual "Deploy to AWS" workflow (build, migrate, roll out).
