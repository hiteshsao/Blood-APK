// Build-time settings that must not live in app.json / git:
// - Firebase (FCM): google-services.json next to this file (docs/FIREBASE_SETUP.md)
// Maps use OpenStreetMap in a WebView (src/components/osm), so no Google Maps key is needed.
// Without google-services.json the app still builds; push then needs Expo Go / dev builds.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const android = { ...config.android };

  const servicesFile = './google-services.json';
  if (fs.existsSync(path.join(__dirname, servicesFile))) {
    android.googleServicesFile = servicesFile;
  }

  return { ...config, android };
};
