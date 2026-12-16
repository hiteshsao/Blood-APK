/**
 * City Help 24x7 uses ONE unified account (role USER). Anyone can request blood;
 * a user is a donor only after enabling a donor profile (donorEnabled).
 * Legacy DONOR / RECIPIENT accounts are still honoured.
 * Mirrors mobile/src/utils/userRoles.js.
 */
export const isDonorUser = (user) =>
  !!user && (user.donorEnabled === true || user.role === 'DONOR');

/** Anyone signed in can ask for blood or raise an SOS, admins included (emergencies are not role-bound). */
export const canRequestBlood = (user) =>
  !!user && ['USER', 'RECIPIENT', 'DONOR', 'ADMIN'].includes(user.role);

export const isAdminUser = (user) => !!user && user.role === 'ADMIN';

/** Best landing dashboard for a signed-in user. */
export const homePathFor = (user) => {
  if (isAdminUser(user)) return '/admin';
  if (isDonorUser(user)) return '/donor/dashboard';
  if (canRequestBlood(user)) return '/recipient/dashboard';
  return '/';
};
