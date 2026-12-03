/**
 * Bottom tabs: Home, Blood, SOS (centre), Services, Profile.
 * Blood (route name "Requests") holds My Requests, Help Others and Find Donors.
 * Services is the Raigarh City Directory (hidden when the directory feature is switched off).
 * The SOS tab is a raised button that opens the SOS sheet.
 */
const TAB = {
  home: { name: 'Home', label: 'Home', icon: 'home-outline', iconActive: 'home' },
  services: { name: 'Services', label: 'Services', icon: 'grid-outline', iconActive: 'grid' },
  blood: { name: 'Requests', label: 'Blood', icon: 'water-outline', iconActive: 'water' },
  profile: { name: 'Profile', label: 'Profile', icon: 'person-outline', iconActive: 'person' },
  sos: { name: 'SOS', label: 'SOS', isSos: true },
};

export const getTabs = (features = {}) =>
  [TAB.home, TAB.blood, TAB.sos, features.directory === false ? null : TAB.services, TAB.profile].filter(Boolean);

export default getTabs;
