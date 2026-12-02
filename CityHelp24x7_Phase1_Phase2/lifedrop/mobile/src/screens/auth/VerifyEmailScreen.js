import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, ScrollView, KeyboardAvoidingView, Platform, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import CustomButton from '../../components/CustomButton';
import Card from '../../components/Card';
import OtpInput from '../../components/OtpInput';

/** After sign-up (or login with an unconfirmed email): enter the emailed code, then the app opens. */
export const VerifyEmailScreen = ({ navigation, route }) => {
  const email = route?.params?.email || '';
  const { verifyOtp, sendOtp } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(`We sent a 6-digit code to ${email}. Check inbox and spam.`);
  const [wait, setWait] = useState(60);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async () => {
    setError(null);
    if (code.length !== 6) return setError('Enter the 6-digit code from the email.');
    setBusy(true);
    try {
      await verifyOtp(email, code); // token saved -> AppNavigator opens the app
    } catch (err) {
      if (!err?.response) setError('Server is waking up or unreachable. Try again in a minute.');
      else if (err.response.status === 401) setError('Wrong or expired code. Check it or send a new one.');
      else setError(err.response.data?.message || 'Could not verify the code.');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError(null);
    try {
      await sendOtp(email);
      setInfo(`New code sent to ${email}.`);
      setCode('');
      setWait(60);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not send a new code.');
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.back} activeOpacity={0.7}>
            <Feather name="arrow-left" size={18} color="#475569" />
            <Text style={styles.backText}>Back to sign in</Text>
          </TouchableOpacity>
          <View style={styles.iconWrap}>
            <Ionicons name="mail-open-outline" size={34} color="#C62828" />
          </View>
          <Text style={styles.title}>Verify your email</Text>
          <Text style={styles.subtitle}>{info}</Text>
          <Card style={styles.card}>
            {!!error && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
            <OtpInput code={code} onChangeCode={setCode} length={6} disabled={busy} />
            <View style={{ height: 16 }} />
            <CustomButton title="Verify and continue" onPress={verify} loading={busy} />
            <TouchableOpacity onPress={resend} disabled={wait > 0 || busy} style={styles.resend} activeOpacity={0.7}>
              <Text style={[styles.resendText, wait > 0 && { color: '#94A3B8' }]}>
                {wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
              </Text>
            </TouchableOpacity>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF8F8' },
  flex: { flex: 1 },
  scroll: { padding: 20, flexGrow: 1 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 20 },
  backText: { color: '#475569', fontWeight: '600' },
  iconWrap: { alignSelf: 'center', width: 72, height: 72, borderRadius: 36, backgroundColor: '#FEE2E2', alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 16, fontSize: 24, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  subtitle: { marginTop: 8, marginBottom: 20, color: '#475569', textAlign: 'center', lineHeight: 20 },
  card: { padding: 20 },
  errorBanner: { backgroundColor: '#FEE2E2', borderRadius: 10, padding: 10, marginBottom: 14 },
  errorText: { color: '#B91C1C', fontWeight: '600' },
  resend: { alignSelf: 'center', marginTop: 14, padding: 6 },
  resendText: { color: '#C62828', fontWeight: '700' },
});

export default VerifyEmailScreen;
