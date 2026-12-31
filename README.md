# Broker CRM prototype

Fictional data only. Everything is stored in the browser; Settings has "Reset demo".

    npm install
    npm run dev      # open the printed address
    npm test
    npm run build

## Walkthrough to give a broker
1. Add Rahul Sharma: buy, 2 BHK, NIBM/Kondhwa/Undri, ₹70–85 lakh, parking, ready to move.
2. Share two suitable properties on WhatsApp. Use your own number so no stranger is messaged.
3. Schedule a call.
4. Add a new flat and see whether Rahul turns up.

Rahul is deliberately not in the demo data.

## Deploy
Cloudflare Pages builds and publishes every push to `main`.

- Build command: `npm test && npm run build` (a failing test stops the deploy)
- Output directory: `dist`
