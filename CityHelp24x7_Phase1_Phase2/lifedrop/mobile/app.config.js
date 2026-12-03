// Build-time settings that must not live in app.json / git:
// - Firebase (FCM): google-services.json next to this file (docs/FIREBASE_SETUP.md)
// - Google Maps key: GOOGLE_MAPS_API_KEY as an EAS environment variable (docs/GOOGLE_MAPS_SETUP.md)
// Without them the app still builds; push needs Expo Go / dev builds and the map stays blank.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const android = { ...config.android };

  const servicesFile = './google-services.json';
  if (fs.existsSync(path.join(__dirname, servicesFile))) {
    android.googleServicesFile = servicesFile;
  }

  const mapsKey = process.env.GOOGLE_MAPS_API_KEY;
  if (mapsKey) {
    android.config = { ...android.config, googleMaps: { apiKey: mapsKey } };
  }

  return { ...config, android, extra: { ...config.extra, mapsEnabled: !!mapsKey } };
};
