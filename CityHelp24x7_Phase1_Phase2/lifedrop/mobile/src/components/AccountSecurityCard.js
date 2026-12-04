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

/**
 * Profile card: change password (needs the current one), reset password with an emailed code
 * (for users who forgot it or only ever logged in with OTP), and sign out of every device.
 * This device stays signed in after a change or reset.
 */
export const AccountSecurityCard = () => {
  const { user, login, logout } = useAuth();
  const [mode, setMode] = useState(null); // null | 'change' | 'reset'
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);

  const clearForm = () => {
    setCurrent('');
    setNext('');
    setConfirm('');
    setCode('');
    setCodeSent(false);
    setError(null);
    setInfo(null);
  };

  const toggle = (m) => {
    clearForm();
    setMode(mode === m ? null : m);
  };

  const sendCode = async () => {
    setError(null);
    setInfo(null);
    if (!user?.email) return setError('No email on your account. Please contact support.');
    setBusy(true);
    try {
      await authApi.forgotPassword(user.email);
      setCodeSent(true);
      setInfo(`We sent a 6-digit code to ${user.email}. It may take a minute; check spam too.`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not send the code. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const resetWithCode = async () => {
    setError(null);
    if (!/^\d{6}$/.test(code.trim())) return setError('Enter the 6-digit code from your email.');
    if (next.length < 8) return setError('New password must be at least 8 characters.');
    if (next !== confirm) return setError('New passwords do not match.');
    setBusy(true);
    try {
      const data = await authApi.resetPassword(user.email, code, next);
      await login(data.token, data.user || user);
      clearForm();
      setMode(null);
      Alert.alert('Password reset', 'Your new password is set. Your other devices have been signed out.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not reset password. Check the code and try again.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setError(null);
    if (!current) return setError('Enter your current password.');
    if (next.length < 8) return setError('New password must be at least 8 characters.');
    if (next !== confirm) return setError('New passwords do not match.');
    setBusy(true);
    try {
      const data = await authApi.changePassword(current, next);
      await login(data.token, data.user || user);
      clearForm();
      setMode(null);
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

      <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={() => toggle('change')}>
        <View style={styles.iconBox}>
          <Feather name="lock" size={17} color={colors.brand.main} />
        </View>
        <Text style={styles.rowText}>Change password</Text>
        <Ionicons name={mode === 'change' ? 'chevron-up' : 'chevron-down'} size={18} color={colors.lightMuted} />
      </TouchableOpacity>

      {mode === 'change' ? (
        <View style={styles.form}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <InputField label="Current password" value={current} onChangeText={setCurrent} isPassword placeholder="Current password" />
          <InputField label="New password" value={next} onChangeText={setNext} isPassword placeholder="At least 8 characters" />
          <InputField label="Confirm new password" value={confirm} onChangeText={setConfirm} isPassword placeholder="Type it again" />
          <CustomButton title="Save new password" onPress={save} loading={busy} />
          <TouchableOpacity onPress={() => toggle('reset')} style={styles.linkBtn}>
            <Text style={styles.link}>Forgot current password? Reset with email code</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={() => toggle('reset')}>
        <View style={styles.iconBox}>
          <Feather name="mail" size={17} color={colors.brand.main} />
        </View>
        <Text style={styles.rowText}>Reset password (email code)</Text>
        <Ionicons name={mode === 'reset' ? 'chevron-up' : 'chevron-down'} size={18} color={colors.lightMuted} />
      </TouchableOpacity>

      {mode === 'reset' ? (
        <View style={styles.form}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {!codeSent ? (
            <>
              <Text style={styles.hint}>
                We will email a 6-digit code to {user?.email || 'your email'}. Use it to set a new password.
              </Text>
              <CustomButton title="Send code" onPress={sendCode} loading={busy} />
            </>
          ) : (
            <>
              {info ? <Text style={styles.info}>{info}</Text> : null}
              <InputField label="Code from email" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="6-digit code" />
              <InputField label="New password" value={next} onChangeText={setNext} isPassword placeholder="At least 8 characters" />
              <InputField label="Confirm new password" value={confirm} onChangeText={setConfirm} isPassword placeholder="Type it again" />
              <CustomButton title="Reset password" onPress={resetWithCode} loading={busy} />
              <TouchableOpacity onPress={sendCode} disabled={busy} style={styles.linkBtn}>
                <Text style={styles.link}>Didn't get it? Send code again</Text>
              </TouchableOpacity>
            </>
          )}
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
  hint: { fontFamily: fontFamilies.regular, fontSize: 13, color: colors.muted, marginBottom: spacing.md, lineHeight: 19 },
  info: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.success || colors.ink, marginBottom: spacing.sm, lineHeight: 19 },
  linkBtn: { paddingVertical: spacing.sm, alignItems: 'center' },
  link: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: colors.brand.main },
  error: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.danger, marginBottom: spacing.sm },
});

export default AccountSecurityCard;
