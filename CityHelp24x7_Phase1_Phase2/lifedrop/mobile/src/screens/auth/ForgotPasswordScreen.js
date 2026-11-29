import React, { useState } from 'react';
import { StyleSheet, View, Text, ScrollView, KeyboardAvoidingView, Platform, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../api/authApi';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import CustomButton from '../../components/CustomButton';
import InputField from '../../components/InputField';
import Card from '../../components/Card';
import OtpInput from '../../components/OtpInput';

const errorText = (err, fallback) => {
  if (!err?.response) return 'Server is waking up or unreachable. Please wait a minute and try again.';
  if (err.response.status === 401) return 'Wrong or expired code. Request a new one.';
  return err.response.data?.message || fallback;
};

/** Forgot password: email -> 6-digit code + new password. Signs the user in on success. */
export const ForgotPasswordScreen = ({ navigation, route }) => {
  const { login } = useAuth();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState(route?.params?.email || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);

  const sendCode = async () => {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter the email you registered with.');
      return;
    }
    setBusy(true);
    try {
      await authApi.forgotPassword(email);
      setInfo(`If ${email.trim()} is registered, a 6-digit code has been emailed.`);
      setStep(2);
    } catch (err) {
      setError(errorText(err, 'Could not send the code.'));
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setError(null);
    if (code.length !== 6) return setError('Enter the 6-digit code from the email.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const data = await authApi.resetPassword(email, code, password);
      await login(data.token, data.user); // AppNavigator switches to the app
    } catch (err) {
      setError(errorText(err, 'Could not reset password.'));
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={20} color={colors.brand.main} />
            <Text style={styles.backText}>Back to sign in</Text>
          </TouchableOpacity>

          <View style={styles.iconWrap}>
            <Feather name="key" size={26} color={colors.brand.main} />
          </View>
          <Text style={styles.title}>Forgot password</Text>
          <Text style={styles.subtitle}>
            {step === 1 ? 'We will email you a 6-digit code to set a new password.' : info}
          </Text>

          <Card style={styles.card}>
            {error ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {step === 1 ? (
              <>
                <InputField
                  label="Email Address"
                  placeholder="you@example.com"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  leftIcon={<Feather name="mail" size={18} color={colors.muted} />}
                />
                <CustomButton title="Send code" onPress={sendCode} loading={busy} />
              </>
            ) : (
              <>
                <Text style={styles.label}>6-digit code</Text>
                <OtpInput code={code} onChangeCode={setCode} length={6} disabled={busy} />
                <View style={{ height: spacing.lg }} />
                <InputField
                  label="New password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChangeText={setPassword}
                  isPassword
                  leftIcon={<Feather name="lock" size={18} color={colors.muted} />}
                />
                <InputField
                  label="Confirm new password"
                  placeholder="Type it again"
                  value={confirm}
                  onChangeText={setConfirm}
                  isPassword
                  leftIcon={<Feather name="lock" size={18} color={colors.muted} />}
                />
                <CustomButton title="Reset password" onPress={reset} loading={busy} />
                <TouchableOpacity onPress={sendCode} disabled={busy} style={styles.resend} activeOpacity={0.7}>
                  <Text style={styles.resendText}>Resend code</Text>
                </TouchableOpacity>
              </>
            )}
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  flex: { flex: 1 },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  back: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xl },
  backText: { fontFamily: fontFamilies.semiBold, fontSize: 14, color: colors.brand.main, marginLeft: 6 },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.brand.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fontFamilies.extraBold, fontSize: 26, color: colors.ink, marginTop: spacing.md },
  subtitle: { fontFamily: fontFamilies.medium, fontSize: 14, color: colors.muted, marginTop: 4, marginBottom: spacing.lg },
  card: { padding: spacing.lg },
  label: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: colors.ink, marginBottom: spacing.sm },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: { flex: 1, marginLeft: 8, fontFamily: fontFamilies.medium, fontSize: 13, color: colors.danger },
  resend: { alignItems: 'center', marginTop: spacing.md },
  resendText: { fontFamily: fontFamilies.semiBold, fontSize: 14, color: colors.brand.main },
});

export default ForgotPasswordScreen;
