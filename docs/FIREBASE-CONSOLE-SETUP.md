# Firebase Console Setup Guide (`studysync-al-2026`)

Follow these three steps in the Firebase Console for project **`studysync-al-2026`** so sign-in, cloud backups, support messages, and Founder Studio work cleanly across **`https://parry-focus.web.app`** and the Windows desktop app.

Open the project console:
`https://console.firebase.google.com/project/studysync-al-2026`

---

## Step 1: Enable Authentication Providers & Authorized Domains

1. In the left sidebar, open **Build -> Authentication -> Sign-in method**.
2. Enable **Email/Password** (turn on the top toggle and click **Save**).
   - *Why:* Prevents `auth/operation-not-allowed` when users sign up or sign in with email and password.
3. Click **Add new provider -> Google**, turn on **Enable**, choose a **Project support email**, set the public-facing name to **PARRY Focus**, and click **Save**.
4. Open **Authentication -> Settings -> Authorized domains** and make sure all of the following domains are listed:
   - `parry-focus.web.app`
   - `parry-focus.firebaseapp.com`
   - `studysync-al-2026.firebaseapp.com`
   - `localhost`
   - `127.0.0.1`
   - *Why:* Prevents `auth/unauthorized-domain` during Google pop-up sign-in and desktop browser-auth handoff.

---

## Step 2: Publish Firestore Security Rules (`firestore.rules`)

1. Open **Build -> Firestore Database -> Rules** (or run from the repository root with Firebase CLI: `firebase deploy --only firestore:rules --project studysync-al-2026`).
2. Ensure the published rules match `firestore.rules` in the repository root. Key rules included:
   - `/users/{uid}` and nested user subcollections: readable and writable by the matching signed-in user or a verified Founder.
   - `/admins/{uid}`: readable only by the matching signed-in user (`allow write: if false` so admin privileges can never be written from client apps).
   - `/changelogs/{releaseId}` and `/system_config/{docId}`: publicly readable (`allow read: if true`), writable only by a verified Founder.
   - `/feedback/{ticketId}`: anyone can submit support tickets containing the required fields (`email`, `category`, `platform`, `subject`, `message`, `status`, `createdAt`, `message.size() <= 4000`); readable by Founders or the signed-in ticket owner (`resource.data.uid == request.auth.uid`).
   - `/telemetry_batches/{batchId}`: opt-in consent-based event batches (`eventCount <= 80`), readable by Founders, deletable by Founders or the owning signed-in user.
3. Click **Publish** if editing in the browser console.
4. Optionally deploy composite indexes from `firestore.indexes.json`:
   ```bash
   firebase deploy --only firestore:indexes --project studysync-al-2026
   ```

---

## Step 3: Create the Founder Admin Record (`/admins/{uid}`)

1. Sign in once at `https://parry-focus.web.app/app` using your founder Google or email account.
2. Open **Build -> Authentication -> Users** in the Firebase Console and copy your account's **User UID**.
3. Open **Build -> Firestore Database -> Data**.
4. Click **Start collection** (or open the existing `admins` collection):
   - **Collection ID:** `admins`
   - **Document ID:** paste your exact `<YOUR_FIREBASE_USER_UID>`
   - **Field:** `role` | **Type:** `string` | **Value:** `FOUNDER`
5. Click **Save**.
6. Reload `https://parry-focus.web.app/admin` — **Founder Studio** will open automatically for that signed-in account.

---

## Quick Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| Sign-in says method is disabled (`auth/operation-not-allowed`) | Email/Password or Google provider not enabled | Complete Step 1 (providers) |
| Sign-in says domain not authorized (`auth/unauthorized-domain`) | `parry-focus.web.app` or `localhost` missing | Complete Step 1 (authorized domains) |
| Profile sync or support inbox shows permission error (`permission-denied`) | Default deny Firestore rules still active | Publish `firestore.rules` (Step 2) |
| `/admin` shows locked 404 screen while signed in | Missing `/admins/{uid}` document or wrong `role` value | Add `/admins/{uid}` with `role: "FOUNDER"` (Step 3) |
