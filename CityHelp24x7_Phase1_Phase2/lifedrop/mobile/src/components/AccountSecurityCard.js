import React, { useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Alert } from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api/authApi';
import { colors } from '../theme/colors';
import { fontFamilies } from '../theme/typography';
import { spacing } from '../theme/spacing';
import Card from './Card';
import InputField from './InputField';
import CustomButton from './CustomButton';

/** Profile card: change password (this device stays signed in) and sign out of every device. */
export const AccountSecurityCard = () => {
  const { user, login, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setError(null);
    if (!current) return setError('Enter your current password.');
    if (next.length < 8) return setError('New password must be at least 8 characters.');
    if (next !== confirm) return setError('New passwords do not match.');
    setBusy(true);
    try {
      const data = await authApi.changePassword(current, next);
      await login(data.token, data.user || user);
      setCurrent('');
      setNext('');
      setConfirm('');
      setOpen(false);
      Alert.alert('Password changed', 'Your other devices have been signed out.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not change password.');
    } finally {
      setBusy(false);
    }
  };

  const logoutAll = () => {
    Alert.alert('Sign out everywhere?', 'You will be signed out of MyCityZone on every phone and browser.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out all',
        style: 'destructive',
        onPress: async () => {
          try {
            await authApi.logoutAll();
          } catch (err) {
            // even if the call fails we still sign out locally
          }
          await logout();
        },
      },
    ]);
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Login & security</Text>

      <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={() => setOpen(!open)}>
        <View style={styles.iconBox}>
          <Feather name="lock" size={17} color={colors.brand.main} />
        </View>
        <Text style={styles.rowText}>Change password</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.lightMuted} />
      </TouchableOpacity>

      {open ? (
        <View style={styles.form}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <InputField label="Current password" value={current} onChangeText={setCurrent} isPassword placeholder="Current password" />
          <InputField label="New password" value={next} onChangeText={setNext} isPassword placeholder="At least 8 characters" />
          <InputField label="Confirm new password" value={confirm} onChangeText={setConfirm} isPassword placeholder="Type it again" />
          <CustomButton title="Save new password" onPress={save} loading={busy} />
        </View>
      ) : null}

      <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={logoutAll}>
        <View style={styles.iconBox}>
          <Ionicons name="phone-portrait-outline" size={17} color={colors.brand.main} />
        </View>
        <Text style={styles.rowText}>Sign out of all devices</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.lightMuted} />
      </TouchableOpacity>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg, padding: spacing.lg },
  title: { fontFamily: fontFamilies.bold, fontSize: 16, color: colors.ink, marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.brand.tint,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  rowText: { flex: 1, fontFamily: fontFamilies.semiBold, fontSize: 14, color: colors.ink },
  form: { paddingBottom: spacing.sm },
  error: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.danger, marginBottom: spacing.sm },
});

export default AccountSecurityCard;
