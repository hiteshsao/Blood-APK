/**
 * Bottom tabs: Home, Services, SOS, Requests, Donors, Profile.
 * Services is the Raigarh City Directory (hidden when the directory feature is switched off).
 * The SOS tab is a raised button that opens the SOS sheet.
 */
const TAB = {
  home: { name: 'Home', label: 'Home', icon: 'home-outline', iconActive: 'home' },
  services: { name: 'Services', label: 'Services', icon: 'grid-outline', iconActive: 'grid' },
  requests: { name: 'Requests', label: 'Requests', icon: 'list-outline', iconActive: 'list' },
  donors: { name: 'Donors', label: 'Donors', icon: 'people-outline', iconActive: 'people' },
  profile: { name: 'Profile', label: 'Profile', icon: 'person-outline', iconActive: 'person' },
  sos: { name: 'SOS', label: 'SOS', isSos: true },
};

export const getTabs = (features = {}) =>
  [TAB.home, features.directory === false ? null : TAB.services, TAB.sos, TAB.requests, TAB.donors, TAB.profile].filter(Boolean);

export default getTabs;
