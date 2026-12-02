// Adds Firebase (FCM) to the Android build once google-services.json is placed next to this file.
// Without the file the app still builds; push then only works in Expo Go / dev builds.
// See docs/FIREBASE_SETUP.md.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const file = './google-services.json';
  if (fs.existsSync(path.join(__dirname, file))) {
    config.android = { ...config.android, googleServicesFile: file };
  }
  return config;
};
