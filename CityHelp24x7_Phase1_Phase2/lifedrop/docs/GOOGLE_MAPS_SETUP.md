# Google Maps key for the Android app

The app shows maps (request location, donors, hospitals). On Android, Google Maps needs an
API key, or the map area stays blank. Do this yourself, in your own Google account. Never
paste the key into a chat or commit it. About 10 minutes.

## 1. Create the key

1. Open https://console.cloud.google.com and pick (or create) a project, e.g. `MyCityZone`.
   You can use the same project Firebase created.
2. **APIs & Services > Library**: search **Maps SDK for Android** and click **Enable**.
3. **APIs & Services > Credentials > Create credentials > API key**. Copy the key.
4. Google may ask for billing. Maps SDK for Android mobile map loads are free; billing just has
   to be on the account.

## 2. Lock the key to your app (important)

Click the new key and set:

- **Application restrictions:** Android apps > **Add**
  - Package name: `com.lifedrop.app`
  - SHA-1: run `npx eas-cli credentials` in `lifedrop/mobile`, choose Android > production,
    and copy the **SHA-1 fingerprint** shown for the keystore. (If you use Play Store app
    signing later, also add the SHA-1 from Play Console > App integrity.)
- **API restrictions:** Restrict key > tick only **Maps SDK for Android**.

Save. A locked key is useless to anyone who copies it out of the APK.

## 3. Give the key to EAS (not to git)

From `lifedrop/mobile`:

```powershell
npx eas-cli env:create --name GOOGLE_MAPS_API_KEY --environment production --environment preview --visibility sensitive
```

Paste the key when asked. `mobile/app.config.js` reads it during the build.

## 4. Build

```powershell
npx eas-cli build -p android --profile preview
```

Open "Request blood" in the new APK: the map should show Raigarh.
