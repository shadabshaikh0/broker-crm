# Broker CRM

A free, mobile-first CRM for independent property brokers. It keeps leads and flats, matches one to the other, and prepares WhatsApp messages. It is an early test version.

**Live:** https://broker-crm.sshadabshaikh7703.workers.dev · **Privacy:** [policy](https://broker-crm.sshadabshaikh7703.workers.dev/privacy)

## What it does
- **Today:** the calls, visits and owner checks that need doing.
- **Leads and flats:** add them, or paste a WhatsApp listing to fill the form. Search and filter, with one clear status on each.
- **Matching:** exact, near and "verify" matches, in both directions.
- **Sharing:** a WhatsApp draft that never includes owner details or private notes. You send it yourself.
- **Follow-ups and site visits.**
- **Your own storage:** optional Google sign-in saves records to a Sheet and photos to a folder in your Drive.

## How data is handled
There is no database. Records live in the browser and, after sign-in, in the broker's own Google Drive. A small Cloudflare Worker handles sign-in and stores nothing. The app asks Google only for your email and for the files it creates (`drive.file`).

## Run it
Needs Node 22 or later.

```bash
npm install
npm run dev     # http://localhost:5173
npm test
npm run build
```

Without Google settings the app works on the device only. A new device starts on a welcome screen, where you can try fictional sample data. To turn on sign-in, follow [SETUP-google.md](SETUP-google.md). Secrets go in `.dev.vars` (never committed) and in Cloudflare.

## Deploy
Cloudflare Workers Builds deploys every push to `main`.

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`

The build runs the tests first, so a failing test stops the deploy.

## Layout
| Folder | Contents |
|---|---|
| `src/domain` | Matching, search, status, message and Sheet layout rules, with tests |
| `src/data` | Device storage, backups and Google sync |
| `src/screens`, `src/components` | The interface (React, Tailwind, shadcn/ui) |
| `worker` | Sign-in routes on Cloudflare |

## Known limits
- One person per account: no teams or shared inventory.
- Editing the Sheet by hand does not change the app; the next save overwrites it.
- No reminders, offline install or Indian-language interface yet.
- Not independently reviewed for security or legal compliance.
