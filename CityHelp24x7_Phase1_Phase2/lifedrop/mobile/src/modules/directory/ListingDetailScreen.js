import React, { useEffect, useState } from 'react';
import {
  StyleSheet, View, Text, ScrollView, Image, TouchableOpacity, Linking, Share, ActivityIndicator, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ScreenHeader from '../../components/ScreenHeader';
import { directoryApi, mediaUrl, errorText } from './directoryApi';
import { callNumber, openWhatsapp, waNumber } from './DirectoryScreen';
import { useAuth } from '../../context/AuthContext';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';

const brand = colors.brand;

/** One directory listing: photos, about, timing and Call / WhatsApp / Directions / Share. */
export const ListingDetailScreen = ({ navigation, route }) => {
  const id = route?.params?.id;
  const { width } = useWindowDimensions();
  const { isAuthenticated } = useAuth();
  const [l, setL] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    directoryApi.listing(id).then(setL).catch((e) => setError(errorText(e)));
  }, [id]);

  const directions = () => {
    const dest = l.latitude != null ? `${l.latitude},${l.longitude}` : `${l.name}, ${l.address || l.mohalla || ''}, Raigarh`;
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`);
  };

  const share = async () => {
    directoryApi.track(l.id, 'SHARE');
    const lines = [l.name, l.categoryName, [l.mohalla, l.address].filter(Boolean).join(', '), l.phone ? `Call: ${l.phone}` : null,
      'Found on MyCityZone, Raigarh City Directory'];
    try {
      await Share.share({ message: lines.filter(Boolean).join('\n') });
    } catch {
      // user closed the sheet
    }
  };

  if (!l) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScreenHeader title="Business" showBack onBack={() => navigation.goBack()} />
        {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={brand.main} style={{ marginTop: 40 }} />}
      </SafeAreaView>
    );
  }

  const photos = l.photoUrls || [];
  const wa = waNumber(l);
  const phones = (l.phones || l.phone || '').split(',').map((p) => p.trim()).filter(Boolean);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title={l.name} subtitle={l.categoryName} showBack onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
        {photos.length ? (
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {photos.map((u) => (
              <Image key={u} source={{ uri: mediaUrl(u) }} style={{ width, height: 220 }} resizeMode="cover" />
            ))}
          </ScrollView>
        ) : null}
        <View style={styles.body}>
          <View style={styles.head}>
            {l.logoUrl ? <Image source={{ uri: mediaUrl(l.logoUrl) }} style={styles.logo} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{l.name}</Text>
              <View style={styles.badges}>
                {l.verified ? <Text style={[styles.badge, styles.badgeOk]}>Verified</Text> : null}
                {l.featured ? <Text style={[styles.badge, styles.badgeTop]}>Top</Text> : null}
                {l.claimed ? (
                  <Text style={[styles.badge, l.openNow ? styles.badgeOk : styles.badgeOff]}>{l.openNow ? 'Open now' : 'Closed now'}</Text>
                ) : null}
              </View>
            </View>
          </View>
          {photos.length > 1 ? <Text style={styles.hint}>Swipe photos ({photos.length})</Text> : null}

          <View style={styles.actions}>
            {phones[0] ? <Action icon="call" label="Call" color={brand.main} onPress={() => callNumber(l, phones[0])} /> : null}
            {wa ? <Action icon="logo-whatsapp" label="WhatsApp" color="#16A34A" onPress={() => openWhatsapp(l, wa)} /> : null}
            <Action icon="navigate" label="Directions" color="#2563EB" onPress={directions} />
            <Action icon="share-social" label="Share" color="#475569" onPress={share} />
          </View>

          <View style={styles.card}>
            {l.mohalla || l.address ? <Row icon="location-outline" text={[l.mohalla, l.address].filter(Boolean).join(', ')} /> : null}
            {phones.map((p) => (
              <TouchableOpacity key={p} onPress={() => callNumber(l, p)}>
                <Row icon="call-outline" text={p} link />
              </TouchableOpacity>
            ))}
            {l.hours ? <Row icon="time-outline" text={l.hours} /> : null}
          </View>

          {l.description ? (
            <View style={styles.card}>
              <Text style={styles.label}>About</Text>
              <Text style={styles.about}>{l.description}</Text>
            </View>
          ) : null}

          {!l.claimed ? (
            <TouchableOpacity
              style={styles.claim}
              activeOpacity={0.85}
              onPress={() => navigation.navigate(isAuthenticated ? 'BusinessForm' : 'Login', isAuthenticated ? { claimId: l.id, claimName: l.name } : undefined)}
            >
              <Ionicons name="storefront-outline" size={18} color={brand.main} />
              <Text style={styles.claimText}>Is this your business? Claim it to add photos and manage it</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const Action = ({ icon, label, color, onPress }) => (
  <TouchableOpacity style={styles.action} activeOpacity={0.85} onPress={onPress}>
    <View style={[styles.actionIcon, { backgroundColor: color }]}>
      <Ionicons name={icon} size={20} color="#FFFFFF" />
    </View>
    <Text style={styles.actionText}>{label}</Text>
  </TouchableOpacity>
);

const Row = ({ icon, text, link }) => (
  <View style={styles.row}>
    <Ionicons name={icon} size={16} color={colors.muted} />
    <Text style={[styles.rowText, link && { color: brand.main }]}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  error: { fontFamily: fontFamilies.medium, color: colors.danger, textAlign: 'center', margin: spacing.xl },
  body: { padding: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 56, height: 56, borderRadius: 16, marginRight: spacing.md, backgroundColor: brand.soft },
  name: { fontFamily: fontFamilies.extraBold, fontSize: 19, color: colors.ink },
  badges: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  badge: { fontFamily: fontFamilies.bold, fontSize: 11, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginRight: 6, overflow: 'hidden' },
  badgeOk: { color: '#15803D', backgroundColor: '#DCFCE7' },
  badgeTop: { color: '#92400E', backgroundColor: '#FEF3C7' },
  badgeOff: { color: colors.muted, backgroundColor: '#F1F5F9' },
  hint: { fontFamily: fontFamilies.medium, fontSize: 11, color: colors.lightMuted, marginTop: 6 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: spacing.lg },
  action: { alignItems: 'center', flex: 1 },
  actionIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontFamily: fontFamilies.semiBold, fontSize: 12, color: colors.ink, marginTop: 6 },
  card: { backgroundColor: '#FFFFFF', borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.md, ...shadows.cardSoft },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 5 },
  rowText: { flex: 1, fontFamily: fontFamilies.medium, fontSize: 14, color: colors.ink, marginLeft: 8 },
  label: { fontFamily: fontFamilies.bold, fontSize: 13, color: colors.muted, marginBottom: 6 },
  about: { fontFamily: fontFamilies.regular, fontSize: 14, color: colors.ink, lineHeight: 21 },
  claim: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: brand.border, backgroundColor: brand.soft, borderRadius: radii.card, padding: spacing.lg,
  },
  claimText: { flex: 1, fontFamily: fontFamilies.semiBold, fontSize: 13, color: brand.dark, marginLeft: 8 },
});

export default ListingDetailScreen;
