import React, { useCallback, useState } from 'react';
import { StyleSheet, View, Text, Image, Modal, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import userApi from '../api/userApi';
import { pickAndUploadPhoto, mediaUrl, errorText } from '../modules/directory/directoryApi';
import { colors } from '../theme/colors';
import { fontFamilies } from '../theme/typography';
import { radii, spacing } from '../theme/spacing';

export const PHOTO_REQUIRED = 'PHOTO_REQUIRED';

/** True when the API refused because the user has no profile photo yet. */
export const isPhotoRequired = (err) => err?.response?.data?.data?.code === PHOTO_REQUIRED;

/** Picks a square photo, uploads it and saves it on the profile. Returns the refreshed user, or null if cancelled. */
export const changeProfilePhoto = async (refreshUser) => {
  const up = await pickAndUploadPhoto({ square: true });
  if (!up) return null;
  await userApi.updateProfile({ photoUrl: up.url });
  return (refreshUser && (await refreshUser())) || { photoUrl: up.url };
};

/** Round photo, or initials when there is none. */
export const Avatar = ({ uri, name, size = 48, style }) => {
  const initials = (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  const box = { width: size, height: size, borderRadius: size / 2 };
  return uri ? (
    <Image source={{ uri: mediaUrl(uri) }} style={[box, styles.avatarBg, style]} />
  ) : (
    <View style={[box, styles.avatarBg, styles.center, style]}>
      <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{initials}</Text>
    </View>
  );
};

/**
 * usePhotoGate(): ask() always resolves true (profile photo is optional).
 * Render {sheet} once in the screen. force(reason) always opens it (for a PHOTO_REQUIRED answer).
 */
export const usePhotoGate = () => {
  const { user, refreshUser } = useAuth();
  const [pending, setPending] = useState(null);

  const open = useCallback((reason) => new Promise((resolve) => setPending({ reason, resolve })), []);
  // Photo is optional: never block the user up front. The sheet only opens via force() when the
  // server answers PHOTO_REQUIRED (i.e. BLOOD_REQUIRE_PHOTO=true was turned on).
  const ask = useCallback(() => Promise.resolve(true), []);

  const close = (ok) => {
    pending?.resolve(ok);
    setPending(null);
  };

  const sheet = (
    <PhotoPromptModal visible={!!pending} reason={pending?.reason} name={user?.name} refreshUser={refreshUser} onClose={close} />
  );
  return { ask, force: open, sheet };
};

const PhotoPromptModal = ({ visible, reason, name, refreshUser, onClose }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const choose = async () => {
    setBusy(true);
    setError('');
    try {
      const done = await changeProfilePhoto(refreshUser);
      if (done) onClose(true);
    } catch (e) {
      setError(errorText(e, 'Could not upload the photo. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => onClose(false)}>
      <View style={styles.bg}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Avatar name={name} size={72} />
            <View style={styles.cam}>
              <Ionicons name="camera" size={16} color="#FFFFFF" />
            </View>
          </View>
          <Text style={styles.title}>Add your profile photo</Text>
          <Text style={styles.body}>
            {reason || 'Blood requesters and donors need a clear face photo, so both sides know who they are meeting.'}
          </Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <TouchableOpacity style={styles.primary} onPress={choose} disabled={busy} activeOpacity={0.85}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="image" size={18} color="#FFFFFF" />}
            <Text style={styles.primaryText}>{busy ? 'Uploading...' : 'Choose photo'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => onClose(false)} disabled={busy} style={styles.secondary}>
            <Text style={styles.secondaryText}>Not now</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  avatarBg: { backgroundColor: colors.brand.soft },
  center: { alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: fontFamilies.extraBold, color: colors.brand.main },
  bg: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: { width: '100%', maxWidth: 380, backgroundColor: '#FFFFFF', borderRadius: 24, padding: spacing.xl, alignItems: 'center' },
  iconWrap: { marginBottom: spacing.md },
  cam: {
    position: 'absolute', right: -2, bottom: -2, backgroundColor: colors.brand.main, borderRadius: 14, width: 28, height: 28,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF',
  },
  title: { fontFamily: fontFamilies.extraBold, fontSize: 18, color: colors.ink, textAlign: 'center' },
  body: { fontFamily: fontFamilies.medium, fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  error: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: colors.danger, textAlign: 'center', marginTop: spacing.md },
  primary: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', backgroundColor: colors.brand.main,
    borderRadius: radii.button, paddingVertical: 14, marginTop: spacing.lg,
  },
  primaryText: { fontFamily: fontFamilies.bold, fontSize: 15, color: '#FFFFFF', marginLeft: 8 },
  secondary: { paddingVertical: 12, marginTop: 4 },
  secondaryText: { fontFamily: fontFamilies.semiBold, fontSize: 14, color: colors.muted },
});
