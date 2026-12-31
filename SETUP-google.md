# Turn on Google sign-in and Sheet sync

You do these once. Button names may differ slightly. Type secrets only into Cloudflare and `.dev.vars`, never into a chat or the code.

## 1. Google Cloud (free)
1. Create a project at https://console.cloud.google.com.
2. In **APIs & Services → Library**, enable **Google Drive API** and **Google Sheets API**.
3. In **Google Auth Platform**, set the audience to **External**, keep it in **Testing**, and add yourself and your friend as test users.
4. Under **Data Access**, add `openid`, `email` and `https://www.googleapis.com/auth/drive.file`. Add no other Drive or Sheets scope.
5. Under **Clients**, create a **Web application** client with these **Authorised redirect URIs**:
   - `http://localhost:5173/api/auth/callback`
   - `https://broker-crm.sshadabshaikh7703.workers.dev/api/auth/callback`

## 2. This computer
1. Copy `dev.vars.example` to `.dev.vars` and fill in the client ID and secret.
2. For `COOKIE_KEY`, use the output of `openssl rand -base64 32`.
3. Run `npm run dev`, open http://localhost:5173/profile.

## 3. Check
- [ ] Sign in, and allow file access when Google asks.
- [ ] Choose "Start with an empty Sheet", then open the Sheet from Profile.
- [ ] Add a lead. It appears in the Leads tab within a few seconds.
- [ ] Come back after more than an hour: changes still save without signing in again.
- [ ] "Disconnect Google" removes the app from https://myaccount.google.com/connections.

## 4. Going live (when the check passes)
1. In Cloudflare, open `broker-crm` → **Settings → Variables and Secrets** and add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `COOKIE_KEY` (the last two as **Secret**). Use a different `COOKIE_KEY` from the one on your computer.
2. Turn on two-step verification for Cloudflare and GitHub.
3. Merge the branch into `main` and deploy.

## 5. Publish the Google app (ends the 7-day sign-in)
1. In **Google Auth Platform → Branding**, leave the logo empty. Adding a logo, or showing your app name, needs brand verification and a domain you own.
2. Under **Audience**, choose **Publish app**.

With only these non-sensitive permissions, Google's pages indicate no review is needed and no test user list applies. Sign in once more after publishing, so the new sign-in is not tied to the 7-day limit.

## Good to know
- Sign-in lasts 30 days from the last use. **While the Google app is in Testing, it ends after 7 days.**
- Changing `COOKIE_KEY` signs everyone out.
- "Sign out" saves to Drive first, then removes the records from the phone. Brokers still need a screen lock.
- Photos are saved to a "Broker CRM photos" folder in the broker's Drive. A removed photo goes to the Drive bin.
- The app overwrites the Sheet. Typing in the Sheet does not change the app.
