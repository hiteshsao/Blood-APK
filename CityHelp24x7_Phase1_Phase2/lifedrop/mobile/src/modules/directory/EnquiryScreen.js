import React, { useEffect, useState } from 'react';
import {
  StyleSheet, View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ScreenHeader from '../../components/ScreenHeader';
import { directoryApi, errorText } from './directoryApi';
import { useAuth } from '../../context/AuthContext';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';

const brand = colors.brand;

/**
 * "Get best price": the user writes what they need. With route.params.listingId it goes to that one business;
 * with categoryId it goes to the businesses of that category that manage their listing in the app.
 * The user's name and phone are shared so the businesses can call back.
 */
export const EnquiryScreen = ({ navigation, route }) => {
  const { listingId, categoryId, title, mohalla: startArea } = route?.params || {};
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [mohalla, setMohalla] = useState(startArea || '');
  const [areas, setAreas] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  useEffect(() => {
    directoryApi.localities().then(setAreas).catch(() => {});
  }, []);

  const send = async () => {
    if (message.trim().length < 5) return setError('Write a little more about what you need.');
    setBusy(true);
    setError('');
    try {
      const res = await directoryApi.enquire({ listingId, categoryId: listingId ? undefined : categoryId, message: message.trim(), mohalla });
      setDone(res.message || 'Sent. Businesses will call you back.');
    } catch (e) {
      setError(errorText(e, 'Could not send'));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScreenHeader title="Get best price" showBack onBack={() => navigation.goBack()} />
        <View style={styles.doneBox}>
          <View style={styles.doneIcon}>
            <Ionicons name="checkmark" size={34} color="#FFFFFF" />
          </View>
          <Text style={styles.doneTitle}>Enquiry sent</Text>
          <Text style={styles.doneText}>{done}</Text>
          <Text style={styles.doneSmall}>Keep your phone nearby. You can see your enquiries under Saved → My enquiries.</Text>
          <TouchableOpacity style={[styles.btn, styles.doneBtn]} onPress={() => navigation.goBack()} activeOpacity={0.9}>
            <Text style={styles.btnText}>Done</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="Get best price" subtitle={title} showBack onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.label}>What do you need?</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder={listingId ? 'e.g. Price for full house painting, 2BHK' : `e.g. Need a ${title || 'service'} tomorrow morning`}
              placeholderTextColor={colors.lightMuted}
              multiline
              maxLength={500}
              style={styles.input}
            />
            <Text style={styles.counter}>{message.length}/500</Text>

            <Text style={[styles.label, { marginTop: spacing.md }]}>Your area (optional)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {['', ...areas.map((a) => a.name)].map((a) => {
                const on = mohalla === a;
                return (
                  <TouchableOpacity key={a || 'none'} onPress={() => setMohalla(a)} style={[styles.chip, on && styles.chipOn]}>
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{a || 'Not now'}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.share}>
            <Ionicons name="person-circle-outline" size={20} color={colors.muted} />
            <Text style={styles.shareText}>
              {listingId ? 'This business' : `Businesses in ${title || 'this category'}`} will see your name
              {user?.name ? ` (${user.name})` : ''} and phone{user?.phone ? ` (${user.phone})` : ''} to call you back.
            </Text>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <TouchableOpacity style={[styles.btn, busy && { opacity: 0.6 }]} onPress={send} disabled={busy} activeOpacity={0.9}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>Send enquiry</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  content: { padding: spacing.lg, paddingBottom: 80 },
  card: { backgroundColor: '#FFFFFF', borderRadius: radii.card, padding: spacing.lg, ...shadows.cardSoft },
  label: { fontFamily: fontFamilies.bold, fontSize: 14, color: colors.ink, marginBottom: spacing.sm },
  input: {
    minHeight: 110, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: radii.input, padding: spacing.md, textAlignVertical: 'top',
    fontFamily: fontFamilies.regular, fontSize: 14, color: colors.ink,
  },
  counter: { fontFamily: fontFamilies.medium, fontSize: 11, color: colors.lightMuted, textAlign: 'right', marginTop: 4 },
  chip: { borderWidth: 1, borderColor: brand.border, borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8, backgroundColor: '#FFFFFF' },
  chipOn: { backgroundColor: brand.main, borderColor: brand.main },
  chipText: { fontFamily: fontFamilies.semiBold, fontSize: 12, color: colors.ink },
  chipTextOn: { color: '#FFFFFF' },
  share: { flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.lg, paddingHorizontal: 4 },
  shareText: { flex: 1, fontFamily: fontFamilies.medium, fontSize: 12.5, color: colors.muted, marginLeft: 8, lineHeight: 18 },
  error: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.danger, textAlign: 'center', marginTop: spacing.md },
  btn: { backgroundColor: brand.main, borderRadius: radii.button, paddingVertical: 15, alignItems: 'center', marginTop: spacing.lg },
  btnText: { fontFamily: fontFamilies.bold, fontSize: 15, color: '#FFFFFF' },
  doneBtn: { alignSelf: 'stretch' },
  doneBox: { alignItems: 'center', padding: spacing.xl, marginTop: spacing.xl },
  doneIcon: { width: 70, height: 70, borderRadius: 35, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  doneTitle: { fontFamily: fontFamilies.extraBold, fontSize: 20, color: colors.ink, marginTop: spacing.md },
  doneText: { fontFamily: fontFamilies.semiBold, fontSize: 14.5, color: colors.ink, textAlign: 'center', marginTop: spacing.sm },
  doneSmall: { fontFamily: fontFamilies.medium, fontSize: 12.5, color: colors.muted, textAlign: 'center', marginTop: spacing.sm },
});

export default EnquiryScreen;
