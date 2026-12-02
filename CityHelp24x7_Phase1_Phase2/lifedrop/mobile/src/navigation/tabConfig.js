/**
 * Bottom tabs: Home, Requests, SOS (centre), Donors, Profile.
 * The City Directory and "Launch your business" open from Home and Profile.
 * The SOS tab is a centre button that opens the SOS sheet.
 */
const TAB = {
  home: { name: 'Home', label: 'Home', icon: 'home-outline', iconActive: 'home' },
  requests: { name: 'Requests', label: 'Requests', icon: 'list-outline', iconActive: 'list' },
  donors: { name: 'Donors', label: 'Donors', icon: 'people-outline', iconActive: 'people' },
  profile: { name: 'Profile', label: 'Profile', icon: 'person-outline', iconActive: 'person' },
  sos: { name: 'SOS', label: 'SOS', isSos: true },
};

// eslint-disable-next-line no-unused-vars
export const getTabs = (features = {}) => [TAB.home, TAB.requests, TAB.sos, TAB.donors, TAB.profile];

export default getTabs;
