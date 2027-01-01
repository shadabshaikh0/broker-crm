# Broker CRM

A mobile-first CRM for independent property brokers that **stores no customer data on its own servers**. Each broker's records live on their phone and, if they sign in, in their own Google Sheet and Drive.

**[Live app](https://broker-crm.sshadabshaikh7703.workers.dev)** (tap *Try with sample data*, no account needed) · **[Privacy policy](https://broker-crm.sshadabshaikh7703.workers.dev/privacy)**

`React 19` `TypeScript` `Vite` `Tailwind 4` `Cloudflare Workers` `Google OAuth (PKCE)` `Sheets & Drive APIs` `PWA`

<table>
  <tr>
    <td><img src="docs/screenshots/today.jpg" width="240" alt="Today screen with calls, visits and an owner check"></td>
    <td><img src="docs/screenshots/leads.jpg" width="240" alt="Leads grouped by what needs action"></td>
    <td><img src="docs/screenshots/properties.jpg" width="240" alt="Properties with status and matching customers"></td>
  </tr>
  <tr>
    <td align="center">Today: what to do now</td>
    <td align="center">Leads, by urgency</td>
    <td align="center">Flats and who they suit</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/customer.jpg" width="240" alt="A customer with matching flats"></td>
    <td><img src="docs/screenshots/flat.jpg" width="240" alt="A flat with photos and matching customers"></td>
    <td><img src="docs/screenshots/share.jpg" width="240" alt="WhatsApp message and picture ready to send"></td>
  </tr>
  <tr>
    <td align="center">Matches for a customer</td>
    <td align="center">Customers for a flat</td>
    <td align="center">Ready for WhatsApp</td>
  </tr>
</table>

<sub>All names, numbers and pictures in the screenshots are made up.</sub>

## The problem
Independent brokers run their business from WhatsApp chats and memory. Enquiries get buried, follow-ups are forgotten, and when a new flat arrives it is hard to recall who wanted it. The app has to work on a phone, need no training, and cost the broker nothing.

## Features
Tap a heading to open it.

<details>
<summary><b>📝 Adding customers and flats</b></summary>
<br>

- Send the customer or owner a ready question form on WhatsApp
- Paste the reply and the fields fill themselves, including lakh, crore and rent amounts
- Quick picks for budgets and amounts, society name suggestions, and new areas added from the form
- Required fields are pointed out one by one, and unfinished entries are kept
- Warnings for a customer with the same number and for a flat that looks already added
- Up to 10 photos per flat, and a location link

</details>

<details>
<summary><b>🎯 Matching</b></summary>
<br>

- Works both ways: flats for a customer, and customers for a flat
- Exact, near and "verify before sharing" groups, each with its reason
- Needs can be a must-have or a nice-to-have
- Optional 5, 10 or 15 percent allowance over budget, or a strict maximum
- Counts of matching flats and customers on every card

</details>

<details>
<summary><b>✅ Today screen</b></summary>
<br>

- Calls and site visits due or late, with one tap to call or mark done
- New flats to send to a customer
- Price drops, with the customers to tell
- Flats not confirmed with the owner for over two weeks
- A three-step getting started list for a new broker

</details>

<details>
<summary><b>📤 Sharing on WhatsApp</b></summary>
<br>

- A ready message that can be edited before sending, signed with the broker's name and number
- A picture with photos, price and details, drawn on the phone
- Extra photos sent in parts, keeping each flat together
- Several flats in one message
- A version for other brokers without society, owner or location
- Records what was sent, and whether the broker confirmed sending it

</details>

<details>
<summary><b>📅 Follow-ups and visits</b></summary>
<br>

- Calls and site visits grouped as overdue, today and coming up
- One-tap times and ready notes
- Booking a visit offers a message for the customer and one for the owner
- Liked or not interested, with the reason
- Reschedule, complete, or undo

</details>

<details>
<summary><b>🔎 Search and filters</b></summary>
<br>

- Search by name, number, area, society, owner or note
- One-tap chips for buy or rent, BHK and area
- More filters for budget, stage, status and furnishing, plus sorting
- Status bands that show what needs action, what is on hold and what is closed
- Pause or archive a customer

</details>

<details>
<summary><b>🔒 Data, backup and offline</b></summary>
<br>

- Works without internet and installs to the home screen
- Optional Google sign-in saves records to the broker's own Sheet and photos to their Drive
- Asks which copy to keep if the Sheet changed elsewhere
- Backup file with photos, and restore
- Customer and flat lists as CSV for Excel or Sheets
- Delete everything, or try with sample data

</details>

<details>
<summary><b>🖼️ Sample picture sent to a customer</b></summary>
<br>

<img src="docs/screenshots/flat-picture.jpg" width="320" alt="Picture generated on the phone for a flat, with photos, price and broker signature">

*The picture is drawn on the phone with the Canvas API, so the details travel with the photos.*

</details>

## Why Google Sheets and Drive, not Supabase
I first planned on Supabase (Postgres, row-level security, Google sign-in). I changed the design before putting any real data in it.

**The deciding factor was custody of data.** A broker's records are other people's names, phone numbers and budgets. Holding them for many brokers would make me responsible for securing them, handling deletion requests, responding to breaches and paying for backups. For a free tool run by one person, the safest database is the one I do not have.

<details>
<summary><b>Comparison, trade-offs and when I would switch</b></summary>
<br>

| | Supabase | Broker's own Sheet and Drive |
|---|---|---|
| Who holds customer data | Me | The broker |
| Running cost | Free plan, then paid | Uses the broker's Google storage |
| Free plan behaviour | [Pauses after a week idle, no backups](https://supabase.com/pricing) | No database to pause. Google keeps Sheet version history |
| If the app shuts down | Data must be exported to the broker | The broker already has it, in a readable Sheet |
| Queries | SQL, indexes, joins | None. Everything is loaded and filtered on the phone |
| Several users on one account | Built in with row-level security | Not supported |
| Concurrent edits | Transactions, row-level updates | Detected, then the broker picks a version |
| Schema changes | Migrations | Old records must stay readable by new code |

**Why this fits here:** one broker has hundreds of records, not millions, so filtering in the browser is instant. No query crosses brokers, so a shared database would buy little.

**What I gave up:** no team accounts or shared inventory, no server-side search, no background jobs such as reminders, and limited insight into how the app is used.

**When I would move to a database:** teams sharing one inventory, brokers co-broking inside the app, server-sent reminders, or data too large to load at once.

A smaller decision followed: sign-in could have stayed on Supabase Auth, but that would keep a user table with a second vendor. A Worker of about 160 lines does the same job and stores nothing.

</details>

## How it is built
**Records and photos go straight from the phone to Google.** The only server code is a small sign-in Worker that stores nothing.

<details>
<summary><b>Architecture</b></summary>
<br>

```mermaid
flowchart LR
  subgraph Phone["Broker's phone (installable PWA)"]
    UI["React screens"] --> Domain["Domain rules<br/>matching, status, messages"]
    UI --> Local[("localStorage: records<br/>IndexedDB: photos")]
    Sync["Sync engine"] <--> Local
    SW["Service worker<br/>offline app files"]
  end
  subgraph CF["Cloudflare"]
    Assets["Static files"]
    Worker["Worker: sign-in only<br/>stores nothing"]
  end
  subgraph Google["Broker's own Google account"]
    Sheet[("Sheet: records")]
    Drive[("Drive folder: photos")]
  end
  Assets --> Phone
  Sync -- "1. ask for access" --> Worker
  Worker -- "2. OAuth" --> OAuth["Google OAuth"]
  Sync -- "3. read and write directly" --> Sheet
  Sync --> Drive
```

</details>

<details>
<summary><b>Sign-in and security</b></summary>
<br>

A browser-only Google sign-in gives access for about an hour. Brokers should not sign in daily, so a Worker runs the OAuth code flow with PKCE and keeps the long-lived refresh token **encrypted in a cookie** instead of in a database.

```mermaid
sequenceDiagram
  participant App as App (browser)
  participant W as Cloudflare Worker
  participant G as Google
  App->>W: GET /api/auth/login
  W->>App: Redirect to Google with state and PKCE challenge
  App->>G: Broker approves
  G->>App: Redirect to callback with code
  App->>W: GET /api/auth/callback
  W->>G: Exchange code and verifier
  G->>W: Refresh token and identity
  W->>App: Encrypted HttpOnly cookie
  App->>W: POST /api/auth/token
  W->>G: Use refresh token
  G->>W: Access token (about 1 hour)
  W->>App: Access token only
  App->>G: Read and write Sheet and Drive
```

| Risk | What guards against it |
|---|---|
| Page scripts stealing the long-lived token | AES-GCM encrypted, `HttpOnly`, `Secure`, `SameSite=Lax`, limited to `/api/auth` |
| Forged or replayed sign-in answer | `state` check and PKCE |
| Another website using the cookie | `Origin` check on every POST |
| Reading the broker's other files | `drive.file` scope: only files this app created |
| Injected scripts | Content-Security-Policy that allows scripts from the app's own origin only |
| Spreadsheet formula injection | Values are written as text or numbers, never formulas |

The sign-in lasts 30 days and renews each time the app is used.

</details>

<details>
<summary><b>Sync and conflicts</b></summary>
<br>

The app is **local-first**: every change is saved on the phone at once, then sent to Google.

```mermaid
flowchart TD
  Change["Broker saves something"] --> Local["Save on the phone"]
  Local --> Wait["Wait 1.5 s for more changes"]
  Wait --> Online{"Online?"}
  Online -- No --> Queue["Mark unsent, retry when back"]
  Online -- Yes --> Stamp{"Sheet stamp same as last time?"}
  Stamp -- No --> Ask["Ask: use my Sheet or this phone?"]
  Stamp -- Yes --> Write["Replace all tabs in one batch request"]
  Write --> Photos["Upload new photos, bin removed ones"]
  Photos --> Done["Saved"]
```

- **One batch request** replaces every tab, so a failed save leaves the Sheet as it was.
- **A random stamp** is written with the data. A different stamp means another device has saved since.
- **Each row has readable columns and one JSON column.** The broker can read the Sheet; the app restores from the JSON without losing fields.
- **Sign-out removes data from the phone** only after everything is confirmed to be in Drive.

</details>

<details>
<summary><b>Data model</b></summary>
<br>

```mermaid
erDiagram
  LEAD ||--o{ FOLLOWUP : has
  LEAD ||--o{ SHARE : receives
  LEAD }o--o{ PROPERTY : "matched at runtime"
  PROPERTY ||--o{ PHOTO : has
  PROPERTY ||--o{ FOLLOWUP : "visit to"
  SHARE }o--o{ PROPERTY : includes
  LEAD {
    string name
    string phone
    string stage
    object requirement
    object reactions
  }
  PROPERTY {
    string locality
    int bhk
    int price
    string status
    object priceDrop
  }
```

Matches are never stored. They are computed from the current records, so they cannot go stale.

</details>

<details>
<summary><b>Matching rules</b></summary>
<br>

A pure function, [`matchOne`](src/domain/matching.ts), is used by both directions.

```mermaid
flowchart TD
  A["Lead and flat"] --> B{"Sale or rent, BHK and area fit?"}
  B -- No --> X["Excluded"]
  B -- Yes --> C{"Within budget, or within tolerance?"}
  C -- No --> X
  C -- Yes --> D{"Any must-have missed?"}
  D -- Yes --> X
  D -- No --> E{"Anything unconfirmed?"}
  E -- Yes --> V["Verify before sharing"]
  E -- No --> F{"Over budget or a nice-to-have missed?"}
  F -- Yes --> N["Near match"]
  F -- No --> M["Exact match"]
```

A flat the customer rejected stays excluded, unless the reason was price and the price has since dropped.

</details>

<details>
<summary><b>Engineering notes and tests</b></summary>
<br>

- **Private fields cannot leak by accident.** Messages and pictures are built from an allow-list of public fields, and tests check that owner details never appear.
- **Phone limits shape the design.** Chrome accepts [10 files per share](https://chromium.googlesource.com/chromium/src/+/main/chrome/browser/webshare/share_service_impl.cc), so photos are split into parts that keep each flat together. Photos are resized to 1280px before storage.
- **Offline:** a small Vite plugin writes the service worker with the list of built files.
- **Indian formats:** prices in lakh and crore, 10-digit mobile normalisation, and reading pasted listings such as `2bhk NIBM 80L`.
- **Tests:** 65 unit tests cover matching, parsing, search, Sheet round trips and the sign-in server. A failing test stops the deploy.

</details>

<details>
<summary><b>Scaling and limits</b></summary>
<br>

- The Sheets API allows [300 writes a minute per project and 60 per user](https://developers.google.com/sheets/api/limits). Debouncing suits a small group; many active brokers would need a higher quota or fewer writes.
- Every save rewrites the whole Sheet, which is simple and safe but grows with the data.
- Checking the stamp and writing are two steps, so two devices saving at the same instant could overwrite each other.
- Editing the Sheet by hand does not change the app.
- One person per account. No reminders, and no Indian-language interface yet.
- Early test version, not independently reviewed for security or legal compliance.

</details>

<details>
<summary><b>Run, deploy and folder layout</b></summary>
<br>

Needs Node 22 or later.

```bash
npm install
npm run dev     # http://localhost:5173
npm test
npm run build
```

Without Google settings the app works on the device only. To turn on sign-in, follow [SETUP-google.md](SETUP-google.md). Secrets go in `.dev.vars` (never committed) and in Cloudflare.

**Deploy**

Cloudflare Workers Builds deploys every push to `main`.

- Build command: `npm run build` (runs the tests first)
- Deploy command: `npx wrangler deploy`

**Layout**

| Folder | Contents |
|---|---|
| `src/domain` | Matching, search, status, message and Sheet layout rules, with tests |
| `src/data` | Device storage, backups, picture drawing and Google sync |
| `src/screens`, `src/components` | The interface (React, Tailwind, shadcn/ui) |
| `worker` | Sign-in routes on Cloudflare |

</details>
