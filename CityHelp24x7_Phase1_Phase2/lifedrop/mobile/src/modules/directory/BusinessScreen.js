import React, { useCallback, useState } from 'react';
import {
  StyleSheet, View, Text, TouchableOpacity, ScrollView, Image, Switch, ActivityIndicator, RefreshControl, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import ScreenHeader from '../../components/ScreenHeader';
import { businessApi, mediaUrl, errorText } from './directoryApi';
import { toFormValues } from './BusinessFormScreen';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';

const brand = colors.brand;

/**
 * "Launch your business": shows where the owner stands.
 *  - nothing yet: what it is + start button
 *  - request pending / rejected: status (with the admin's reason)
 *  - approved: Business Dashboard (open/closed switch, 30-day calls / WhatsApp / views / shares)
 */
const LINK_FIELDS = [
  { key: 'whatsapp', label: 'WhatsApp number', icon: 'logo-whatsapp', color: '#15803D', bg: '#DCFCE7', placeholder: 'WhatsApp number, e.g. 98XXXXXXXX', keyboard: 'phone-pad', max: 20, show: (v) => v },
  { key: 'instagram', label: 'Instagram', icon: 'logo-instagram', color: '#C13584', bg: '#FCE7F3', placeholder: 'Instagram, e.g. @yourshop', keyboard: 'default', max: 120, show: (v) => `@${v}` },
  { key: 'website', label: 'website', icon: 'globe-outline', color: '#2563EB', bg: '#DBEAFE', placeholder: 'Website, e.g. www.yourshop.com', keyboard: 'url', max: 200, show: (v) => v.replace(/^https?:\/\//, '') },
];

export const BusinessScreen = ({ navigation }) => {
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [offer, setOffer] = useState(null); // null = not editing
  const [savingOffer, setSavingOffer] = useState(false);
  const [links, setLinks] = useState(null); // null = not editing, else { whatsapp, instagram, website }
  const [savingLinks, setSavingLinks] = useState(false);
  const [linksError, setLinksError] = useState('');

  const saveLinks = async () => {
    setSavingLinks(true);
    setLinksError('');
    try {
      await businessApi.setLinks(links);
      setLinks(null);
      await load();
    } catch (e) {
      setLinksError(errorText(e, 'Could not save the links'));
    } finally {
      setSavingLinks(false);
    }
  };

  const saveOffer = async (value) => {
    setSavingOffer(true);
    try {
      await businessApi.setOffer(value);
      setOffer(null);
      await load();
    } catch (e) {
      setError(errorText(e, 'Could not save the offer'));
    } finally {
      setSavingOffer(false);
    }
  };

  const load = useCallback(async () => {
    setError('');
    try {
      setMe(await businessApi.me());
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const setOpen = async (open) => {
    setToggling(true);
    try {
      await businessApi.setOpen(open);
      await load();
    } catch (e) {
      setError(errorText(e, 'Could not update'));
    } finally {
      setToggling(false);
    }
  };

  const sub = me?.latestSubmission;
  const pending = sub?.status === 'PENDING';
  const rejected = sub?.status === 'REJECTED';
  const l = me?.listing;
  const s = me?.stats;
  const edit = (initial) => navigation.navigate('BusinessForm', { initial });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title={me?.dashboardOpen ? 'Business Dashboard' : 'Launch your business'}
        subtitle="Raigarh City Directory"
        showBack
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!me && !error ? <ActivityIndicator color={brand.main} style={{ marginTop: 40 }} /> : null}

        {pending ? (
          <View style={[styles.banner, styles.bannerWait]}>
            <Ionicons name="time" size={20} color="#B45309" />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={[styles.bannerTitle, { color: '#92400E' }]}>
                {sub.type === 'EDIT' ? 'Your changes are waiting for approval' : sub.type === 'CLAIM' ? 'Your claim is waiting for approval' : 'Waiting for admin approval'}
              </Text>
              <Text style={styles.bannerText}>We check every business to keep the directory genuine. You will get a notification.</Text>
            </View>
          </View>
        ) : null}
        {rejected ? (
          <View style={[styles.banner, styles.bannerBad]}>
            <Ionicons name="alert-circle" size={20} color={colors.danger} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={[styles.bannerTitle, { color: brand.dark }]}>Not approved</Text>
              <Text style={styles.bannerText}>Reason: {sub.rejectReason}</Text>
              <TouchableOpacity onPress={() => edit(toFormValues(sub))}>
                <Text style={styles.link}>Fix and send again</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {me && !me.dashboardOpen && !sub ? (
          <View style={styles.card}>
            <View style={styles.heroIcon}>
              <Ionicons name="storefront" size={28} color="#FFFFFF" />
            </View>
            <Text style={styles.heroTitle}>Put your business on MyCityZone</Text>
            {[
              'Free listing in the Raigarh City Directory',
              'Your logo, up to 5 photos, timing and map location',
              'Customers call or WhatsApp you directly',
              'See how many people viewed and called you',
              'Get customer enquiries, reviews and post offers',
            ].map((t) => (
              <View key={t} style={styles.point}>
                <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                <Text style={styles.pointText}>{t}</Text>
              </View>
            ))}
            <TouchableOpacity style={styles.primary} onPress={() => edit(null)} activeOpacity={0.9}>
              <Text style={styles.primaryText}>Start: add your business</Text>
            </TouchableOpacity>
            <Text style={styles.small}>Already listed? Open it in the City Directory and tap "Claim".</Text>
          </View>
        ) : null}

        {me && !me.dashboardOpen && pending ? <PendingPreview sub={sub} /> : null}

        {me?.dashboardOpen && l ? (
          <>
            <View style={styles.card}>
              <View style={styles.row}>
                {l.logoUrl ? <Image source={{ uri: mediaUrl(l.logoUrl) }} style={styles.logo} /> : null}
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>
                    {l.name} {l.verified ? <Ionicons name="checkmark-circle" size={16} color={colors.success} /> : null}
                  </Text>
                  <Text style={styles.sub}>{l.categoryName} · {l.mohalla}</Text>
                </View>
              </View>
              <View style={[styles.row, styles.openRow]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.openTitle}>{l.openNow ? 'Open now' : 'Closed now'}</Text>
                  <Text style={styles.small2}>Customers see this on your listing</Text>
                </View>
                <Switch
                  value={!!l.openNow}
                  disabled={toggling}
                  onValueChange={setOpen}
                  trackColor={{ true: '#86EFAC', false: '#E2E8F0' }}
                  thumbColor={l.openNow ? colors.success : '#94A3B8'}
                />
              </View>
              <View style={styles.btnRow}>
                <TouchableOpacity
                  style={styles.secondary}
                  disabled={pending}
                  onPress={() => edit(toFormValues(l))}
                  activeOpacity={0.85}
                >
                  <Ionicons name="create-outline" size={16} color={brand.main} />
                  <Text style={styles.secondaryText}>{pending ? 'Changes in review' : 'Edit details'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.secondary} onPress={() => navigation.navigate('ListingDetail', { id: l.id })} activeOpacity={0.85}>
                  <Ionicons name="eye-outline" size={16} color={brand.main} />
                  <Text style={styles.secondaryText}>See live listing</Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity style={styles.leads} activeOpacity={0.9} onPress={() => navigation.navigate('Leads')}>
              <View style={styles.leadsIcon}>
                <Ionicons name="chatbubbles" size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.leadsTitle}>Customer enquiries</Text>
                <Text style={styles.leadsSub}>{me.leads30Days || 0} in the last 30 days</Text>
              </View>
              {me.newLeads ? <Text style={styles.leadsNew}>{me.newLeads} new</Text> : null}
              <Ionicons name="chevron-forward" size={18} color={colors.lightMuted} />
            </TouchableOpacity>

            <View style={styles.card}>
              <Text style={styles.cardLabel}>Offer on your listing</Text>
              {offer === null ? (
                <>
                  <Text style={[styles.detail, !l.offer && { color: colors.muted }]}>
                    {l.offer || 'No offer. Add one like "10% off on first visit" to get more calls.'}
                  </Text>
                  <View style={styles.btnRow}>
                    <TouchableOpacity style={styles.secondary} onPress={() => setOffer(l.offer || '')} activeOpacity={0.85}>
                      <Ionicons name="pricetag-outline" size={16} color={brand.main} />
                      <Text style={styles.secondaryText}>{l.offer ? 'Change offer' : 'Add offer'}</Text>
                    </TouchableOpacity>
                    {l.offer ? (
                      <TouchableOpacity style={styles.secondary} onPress={() => saveOffer('')} disabled={savingOffer} activeOpacity={0.85}>
                        <Ionicons name="close-circle-outline" size={16} color={brand.main} />
                        <Text style={styles.secondaryText}>Remove</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </>
              ) : (
                <>
                  <TextInput
                    value={offer}
                    onChangeText={setOffer}
                    maxLength={120}
                    placeholder="e.g. Free home delivery above ₹500"
                    placeholderTextColor={colors.lightMuted}
                    style={styles.offerInput}
                  />
                  <Text style={styles.small2}>{offer.length}/120 · Shows on your listing right away</Text>
                  <View style={styles.btnRow}>
                    <TouchableOpacity style={styles.secondary} onPress={() => setOffer(null)} activeOpacity={0.85}>
                      <Text style={styles.secondaryText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.secondary, { backgroundColor: brand.main, borderColor: brand.main }]}
                      onPress={() => saveOffer(offer)}
                      disabled={savingOffer}
                      activeOpacity={0.85}
                    >
                      {savingOffer ? <ActivityIndicator color="#FFFFFF" /> : <Text style={[styles.secondaryText, { color: '#FFFFFF' }]}>Save offer</Text>}
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardLabel}>WhatsApp, Instagram & website</Text>
              {links === null ? (
                <>
                  {LINK_FIELDS.map((f) => (
                    <View key={f.key} style={styles.linkRow}>
                      <View style={[styles.linkIcon, { backgroundColor: f.bg }]}>
                        <Ionicons name={f.icon} size={16} color={f.color} />
                      </View>
                      <Text style={[styles.linkValue, !l[f.key] && { color: colors.muted }]} numberOfLines={1}>
                        {l[f.key] ? f.show(l[f.key]) : `No ${f.label}`}
                      </Text>
                    </View>
                  ))}
                  <View style={styles.btnRow}>
                    <TouchableOpacity
                      style={styles.secondary}
                      onPress={() => { setLinksError(''); setLinks({ whatsapp: l.whatsapp || '', instagram: l.instagram || '', website: l.website || '' }); }}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="link-outline" size={16} color={brand.main} />
                      <Text style={styles.secondaryText}>{l.whatsapp || l.instagram || l.website ? 'Edit links' : 'Add links'}</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  {LINK_FIELDS.map((f) => (
                    <View key={f.key} style={styles.linkInputRow}>
                      <View style={[styles.linkIcon, { backgroundColor: f.bg }]}>
                        <Ionicons name={f.icon} size={16} color={f.color} />
                      </View>
                      <TextInput
                        value={links[f.key]}
                        onChangeText={(v) => setLinks((p) => ({ ...p, [f.key]: v }))}
                        placeholder={f.placeholder}
                        placeholderTextColor={colors.lightMuted}
                        keyboardType={f.keyboard}
                        autoCapitalize="none"
                        autoCorrect={false}
                        maxLength={f.max}
                        style={[styles.offerInput, { flex: 1, marginTop: 0 }]}
                      />
                    </View>
                  ))}
                  <Text style={styles.small2}>Customers see these on your listing right away. Leave a box empty to remove it.</Text>
                  {linksError ? <Text style={styles.linksError}>{linksError}</Text> : null}
                  <View style={styles.btnRow}>
                    <TouchableOpacity style={styles.secondary} onPress={() => setLinks(null)} activeOpacity={0.85}>
                      <Text style={styles.secondaryText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.secondary, { backgroundColor: brand.main, borderColor: brand.main }]}
                      onPress={saveLinks}
                      disabled={savingLinks}
                      activeOpacity={0.85}
                    >
                      {savingLinks ? <ActivityIndicator color="#FFFFFF" /> : <Text style={[styles.secondaryText, { color: '#FFFFFF' }]}>Save links</Text>}
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>

            <Text style={styles.section}>Last 30 days</Text>
            <View style={styles.stats}>
              <Stat icon="star" label={l.ratingCount ? `Rating (${l.ratingCount})` : 'Rating'} value={l.ratingCount ? Number(l.rating).toFixed(1) : '–'} color="#F59E0B" />
              <Stat icon="chatbubbles" label="Enquiries" value={me.leads30Days} color={colors.ink} />
              <Stat icon="eye" label="Views" value={s?.views} color="#2563EB" />
              <Stat icon="call" label="Calls" value={s?.calls} color={brand.main} />
              <Stat icon="logo-whatsapp" label="WhatsApp" value={s?.whatsapps} color="#16A34A" />
              <Stat icon="share-social" label="Shares" value={s?.shares} color="#475569" />
            </View>
            <DailyBars days={s?.days || []} />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const PendingPreview = ({ sub }) => (
  <View style={styles.card}>
    <Text style={styles.cardLabel}>What you sent</Text>
    <View style={styles.row}>
      {sub.logoUrl ? <Image source={{ uri: mediaUrl(sub.logoUrl) }} style={styles.logo} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{sub.details.name}</Text>
        <Text style={styles.sub}>{sub.categoryName} · {sub.details.mohalla}</Text>
      </View>
    </View>
    <Text style={styles.detail}>{sub.details.address}</Text>
    <Text style={styles.detail}>{sub.details.phones}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
      {(sub.photoUrls || []).map((u) => (
        <Image key={u} source={{ uri: mediaUrl(u) }} style={styles.previewImg} />
      ))}
    </ScrollView>
  </View>
);

const Stat = ({ icon, label, value, color }) => (
  <View style={styles.stat}>
    <Ionicons name={icon} size={18} color={color} />
    <Text style={styles.statValue}>{value ?? 0}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const DailyBars = ({ days }) => {
  const active = days.filter((d) => d.views + d.calls + d.whatsapps + d.shares > 0).slice(-10).reverse();
  if (!active.length) {
    return <Text style={styles.small}>No activity yet. Share your listing with customers to get started.</Text>;
  }
  const max = Math.max(...active.map((d) => d.views + d.calls + d.whatsapps));
  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>Daily activity</Text>
      {active.map((d) => {
        const total = d.views + d.calls + d.whatsapps;
        return (
          <View key={d.day} style={styles.barRow}>
            <Text style={styles.barDay}>{String(d.day).slice(5)}</Text>
            <View style={styles.barTrack}>
              <View style={[styles.bar, { width: `${Math.max(4, (total / (max || 1)) * 100)}%` }]} />
            </View>
            <Text style={styles.barText}>{d.views}v {d.calls}c {d.whatsapps}w</Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  content: { padding: spacing.lg, paddingBottom: 100 },
  error: { fontFamily: fontFamilies.semiBold, color: colors.danger, textAlign: 'center', marginBottom: spacing.md },
  banner: { flexDirection: 'row', borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.md, borderWidth: 1 },
  bannerWait: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  bannerBad: { backgroundColor: brand.soft, borderColor: brand.border },
  bannerTitle: { fontFamily: fontFamilies.bold, fontSize: 14 },
  bannerText: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, marginTop: 3 },
  link: { fontFamily: fontFamilies.bold, fontSize: 13, color: brand.main, marginTop: 8 },
  card: { backgroundColor: '#FFFFFF', borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.md, ...shadows.cardSoft },
  cardLabel: { fontFamily: fontFamilies.bold, fontSize: 12, color: colors.lightMuted, marginBottom: 8, textTransform: 'uppercase' },
  heroIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: brand.main, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  heroTitle: { fontFamily: fontFamilies.extraBold, fontSize: 18, color: colors.ink, marginBottom: spacing.sm },
  point: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  pointText: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.ink, marginLeft: 8, flex: 1 },
  primary: { backgroundColor: brand.main, borderRadius: radii.button, paddingVertical: 14, alignItems: 'center', marginTop: spacing.lg },
  primaryText: { fontFamily: fontFamilies.bold, fontSize: 15, color: '#FFFFFF' },
  small: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: spacing.md },
  small2: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 52, height: 52, borderRadius: 14, marginRight: spacing.md, backgroundColor: brand.soft },
  name: { fontFamily: fontFamilies.extraBold, fontSize: 16, color: colors.ink },
  sub: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, marginTop: 2 },
  detail: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.ink, marginTop: 6 },
  previewImg: { width: 120, height: 90, borderRadius: 12, marginRight: 8 },
  openRow: { marginTop: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  openTitle: { fontFamily: fontFamilies.bold, fontSize: 14, color: colors.ink },
  btnRow: { flexDirection: 'row', marginTop: spacing.md },
  secondary: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: brand.border, borderRadius: radii.button, paddingVertical: 10, marginRight: 8,
  },
  secondaryText: { fontFamily: fontFamilies.bold, fontSize: 13, color: brand.main, marginLeft: 6 },
  leads: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.md, ...shadows.cardSoft },
  leadsIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  leadsTitle: { fontFamily: fontFamilies.bold, fontSize: 15, color: colors.ink },
  leadsSub: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, marginTop: 2 },
  leadsNew: {
    fontFamily: fontFamilies.bold, fontSize: 11, color: '#FFFFFF', backgroundColor: brand.main, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, marginRight: 6, overflow: 'hidden',
  },
  linkRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  linkInputRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  linkIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  linksError: { fontFamily: fontFamilies.semiBold, fontSize: 12.5, color: colors.danger, marginTop: 6 },
  linkValue: { flex: 1, fontFamily: fontFamilies.medium, fontSize: 14, color: colors.ink },
  offerInput: {
    borderWidth: 1, borderColor: '#E2E8F0', borderRadius: radii.input, paddingHorizontal: spacing.md, paddingVertical: 10,
    fontFamily: fontFamilies.medium, fontSize: 14, color: colors.ink, marginBottom: 4,
  },
  section: { fontFamily: fontFamilies.extraBold, fontSize: 15, color: colors.ink, marginTop: spacing.sm, marginBottom: spacing.sm },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  stat: { width: '48%', backgroundColor: '#FFFFFF', borderRadius: 16, padding: spacing.md, marginBottom: spacing.sm, ...shadows.cardSoft },
  statValue: { fontFamily: fontFamilies.extraBold, fontSize: 22, color: colors.ink, marginTop: 4 },
  statLabel: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted },
  barRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 4 },
  barDay: { width: 44, fontFamily: fontFamilies.semiBold, fontSize: 11, color: colors.muted },
  barTrack: { flex: 1, height: 10, backgroundColor: '#F1F5F9', borderRadius: 5, overflow: 'hidden' },
  bar: { height: 10, backgroundColor: brand.main, borderRadius: 5 },
  barText: { width: 82, textAlign: 'right', fontFamily: fontFamilies.medium, fontSize: 11, color: colors.muted },
});

export default BusinessScreen;
