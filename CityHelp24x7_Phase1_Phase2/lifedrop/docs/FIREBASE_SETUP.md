# Firebase setup for push notifications (Android)

The app sends push notifications through Expo. On Android, Expo delivers them through
Firebase Cloud Messaging (FCM). Without this setup, an APK built with EAS **cannot receive
push notifications**. The SOS popup still works while the app is open, because the app
also checks for urgent requests every 30 seconds.

Do these steps yourself, in your own Google account. Never paste keys or JSON files into a
chat. About 15 minutes.

## 1. Create the Firebase project

1. Open https://console.firebase.google.com and sign in.
2. Click **Create a project**. Name it `MyCityZone`. Google Analytics is optional; you can turn it off.

## 2. Add the Android app

1. In the project, click the **Android** icon (Add app).
2. **Android package name:** `com.lifedrop.app` (must match exactly; it is in `mobile/app.json`).
3. **App nickname:** `MyCityZone`. Leave the SHA-1 empty.
4. Click **Register app**, then **Download google-services.json**.
5. Put the file here: `lifedrop/mobile/google-services.json`.
   `mobile/app.config.js` picks it up automatically on the next build.
6. Skip the remaining "Add Firebase SDK" steps; Expo handles them.

`google-services.json` only identifies the app. It is not a secret, so it can be committed.

## 3. Give Expo permission to send through FCM (the secret part)

1. In Firebase: **Project settings** (gear icon) > **Service accounts**.
2. Click **Generate new private key** and save the JSON file somewhere **outside** the
   project folder (for example `Documents/keys/`). This file **is secret**: never commit it,
   never share it.
3. In a terminal, from `lifedrop/mobile`:

   ```powershell
   npx eas-cli credentials
   ```

   Choose **Android** > **production** (repeat for **preview** if you build preview APKs) >
   **Google Service Account** > **Manage your Google Service Account Key for Push Notifications (FCM V1)** >
   **Set up a Google Service Account Key for Push Notifications (FCM V1)** > **Upload a new service account key**,
   and select the file from step 2.
4. You can delete the local key file afterwards; Expo keeps it encrypted.

## 4. Build and test

1. Build a new APK: `npx eas-cli build -p android --profile preview`.
2. Install it, sign in as a donor, and allow notifications.
3. From a second account, send an **SOS** whose blood group matches the donor.
4. The donor's phone should ring and vibrate even with the app closed. When the app is open,
   the full-screen SOS popup appears.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| No push at all on the APK | Step 3 not done, or done for a different build profile. |
| `InvalidCredentials` in the server log | Upload the service account key again (step 3). |
| Push works but makes no sound | On the phone: Settings > Apps > MyCityZone > Notifications > **Urgent**, set to sound + pop on screen. |
| Phone gets nothing after reinstalling | Sign in again; the app registers a new token. The server deletes dead tokens automatically. |
