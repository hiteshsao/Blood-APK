import React, { useCallback, useEffect, useState } from 'react';
import {
  StyleSheet, View, Text, ScrollView, Image, TouchableOpacity, Linking, Share, ActivityIndicator, useWindowDimensions,
  Modal, TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ScreenHeader from '../../components/ScreenHeader';
import { directoryApi, mediaUrl, errorText } from './directoryApi';
import { callNumber, openWhatsapp, waNumber } from './DirectoryScreen';
import { useAuth } from '../../context/AuthContext';
import { formatTimeAgo } from '../../utils/formatters';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';

const brand = colors.brand;
const STAR = '#F59E0B';

/**
 * One directory listing: photos, rating, offer, Call / WhatsApp / Directions / Share,
 * Save (heart), Get best price (owner-managed businesses) and ratings & reviews.
 */
export const ListingDetailScreen = ({ navigation, route }) => {
  const id = route?.params?.id;
  const { width } = useWindowDimensions();
  const { isAuthenticated } = useAuth();
  const [l, setL] = useState(null);
  const [error, setError] = useState('');
  const [me, setMe] = useState(null);
  const [reviews, setReviews] = useState(null);
  const [reviewPage, setReviewPage] = useState(0);
  const [editing, setEditing] = useState(false);

  const loadReviews = useCallback(
    async (page = 0) => {
      try {
        const r = await directoryApi.reviews(id, page);
        setReviews((prev) =>
          page === 0 || !prev ? r : { ...r, reviews: { ...r.reviews, content: [...prev.reviews.content, ...r.reviews.content] } }
        );
        setReviewPage(page);
      } catch {
        // reviews are extra; the listing still shows
      }
    },
    [id]
  );

  const reload = useCallback(async () => {
    try {
      const fresh = await directoryApi.listing(id);
      setL(fresh);
    } catch (e) {
      setError(errorText(e));
    }
    if (isAuthenticated) directoryApi.listingMe(id).then(setMe).catch(() => {});
    loadReviews(0);
  }, [id, isAuthenticated, loadReviews]);

  useEffect(() => {
    reload();
  }, [reload]);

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

  const toggleFavorite = async () => {
    if (!isAuthenticated) return navigation.navigate('Login');
    const next = !me?.favorite;
    setMe((m) => ({ ...(m || {}), favorite: next }));
    try {
      await directoryApi.setFavorite(id, next);
    } catch (e) {
      setMe((m) => ({ ...(m || {}), favorite: !next }));
      setError(errorText(e, 'Could not save'));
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
  const isOwner = !!me?.owner;
  const reviewList = reviews?.reviews?.content || [];
  const moreReviews = reviews && reviewPage + 1 < (reviews.reviews?.totalPages || 0);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title={l.name}
        subtitle={l.categoryName}
        showBack
        onBack={() => navigation.goBack()}
        rightComponent={
          isOwner ? null : (
            <TouchableOpacity onPress={toggleFavorite} style={styles.heartBtn} hitSlop={8}>
              <Ionicons name={me?.favorite ? 'heart' : 'heart-outline'} size={21} color={brand.main} />
            </TouchableOpacity>
          )
        }
      />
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
                {l.ratingCount ? (
                  <Text style={[styles.badge, styles.badgeRate]}>★ {Number(l.rating).toFixed(1)} · {l.ratingCount} review{l.ratingCount === 1 ? '' : 's'}</Text>
                ) : null}
                {l.verified ? <Text style={[styles.badge, styles.badgeOk]}>Verified</Text> : null}
                {l.featured ? <Text style={[styles.badge, styles.badgeTop]}>Top</Text> : null}
                {l.claimed ? (
                  <Text style={[styles.badge, l.openNow ? styles.badgeOk : styles.badgeOff]}>{l.openNow ? 'Open now' : 'Closed now'}</Text>
                ) : null}
              </View>
            </View>
          </View>
          {photos.length > 1 ? <Text style={styles.hint}>Swipe photos ({photos.length})</Text> : null}

          {l.offer ? (
            <View style={styles.offer}>
              <Ionicons name="pricetag" size={16} color="#B45309" />
              <Text style={styles.offerText}>{l.offer}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            {phones[0] ? <Action icon="call" label="Call" color={brand.main} onPress={() => callNumber(l, phones[0])} /> : null}
            {wa ? <Action icon="logo-whatsapp" label="WhatsApp" color="#16A34A" onPress={() => openWhatsapp(l, wa)} /> : null}
            <Action icon="navigate" label="Directions" color="#2563EB" onPress={directions} />
            <Action icon="share-social" label="Share" color="#475569" onPress={share} />
          </View>

          {l.claimed && !isOwner ? (
            <TouchableOpacity
              style={styles.quote}
              activeOpacity={0.9}
              onPress={() => navigation.navigate(isAuthenticated ? 'Enquiry' : 'Login', isAuthenticated ? { listingId: l.id, title: l.name } : undefined)}
            >
              <Ionicons name="chatbubbles" size={18} color="#FFFFFF" />
              <Text style={styles.quoteText}>Get best price from this business</Text>
              <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          ) : null}

          <View style={styles.card}>
            {l.mohalla || l.address ? <Row icon="location-outline" text={[l.mohalla, l.address].filter(Boolean).join(', ')} /> : null}
            {phones.map((p) => (
              <TouchableOpacity key={p} onPress={() => callNumber(l, p)}>
                <Row icon="call-outline" text={p} link />
              </TouchableOpacity>
            ))}
            {l.hours ? <Row icon="time-outline" text={l.hours} /> : null}
            {l.instagram ? (
              <TouchableOpacity onPress={() => Linking.openURL(`https://www.instagram.com/${encodeURIComponent(l.instagram)}/`)}>
                <Row icon="logo-instagram" text={`@${l.instagram}`} link />
              </TouchableOpacity>
            ) : null}
            {l.website && /^https?:\/\//i.test(l.website) ? (
              <TouchableOpacity onPress={() => Linking.openURL(l.website)}>
                <Row icon="globe-outline" text={l.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')} link />
              </TouchableOpacity>
            ) : null}
          </View>

          {l.description ? (
            <View style={styles.card}>
              <Text style={styles.label}>About</Text>
              <Text style={styles.about}>{l.description}</Text>
            </View>
          ) : null}

          {/* Ratings & reviews */}
          <View style={styles.card}>
            <View style={styles.revHead}>
              <Text style={styles.revTitle}>Ratings & reviews</Text>
              {!isOwner ? (
                <TouchableOpacity onPress={() => (isAuthenticated ? setEditing(true) : navigation.navigate('Login'))}>
                  <Text style={styles.link}>{me?.myReview ? 'Edit your review' : 'Write a review'}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {reviews?.count ? (
              <View style={styles.summary}>
                <View style={styles.avgBox}>
                  <Text style={styles.avg}>{Number(reviews.average).toFixed(1)}</Text>
                  <Stars value={Math.round(reviews.average)} size={13} />
                  <Text style={styles.avgCount}>{reviews.count} rating{reviews.count === 1 ? '' : 's'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  {[5, 4, 3, 2, 1].map((n) => {
                    const c = Number(reviews.breakdown?.[n] || 0);
                    return (
                      <View key={n} style={styles.barRow}>
                        <Text style={styles.barLabel}>{n}</Text>
                        <View style={styles.barTrack}>
                          <View style={[styles.barFill, { width: `${(c / reviews.count) * 100}%` }]} />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : (
              <Text style={styles.noRev}>No reviews yet. {isOwner ? 'Ask your customers to rate you.' : 'Be the first to rate this business.'}</Text>
            )}
            {reviewList.map((r) => (
              <View key={r.id} style={styles.review}>
                <View style={styles.reviewTop}>
                  <View style={styles.revAvatar}>
                    <Text style={styles.revAvatarText}>{(r.userName || 'U').charAt(0)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.revName}>{r.userName}{r.mine ? ' (you)' : ''}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Stars value={r.rating} size={12} />
                      <Text style={styles.revTime}>  {formatTimeAgo(r.updatedAt || r.createdAt)}</Text>
                    </View>
                  </View>
                </View>
                {r.comment ? <Text style={styles.revComment}>{r.comment}</Text> : null}
              </View>
            ))}
            {moreReviews ? (
              <TouchableOpacity onPress={() => loadReviews(reviewPage + 1)} style={{ paddingTop: spacing.sm }}>
                <Text style={[styles.link, { textAlign: 'center' }]}>Show more reviews</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {!l.claimed ? (
            <TouchableOpacity
              style={styles.claim}
              activeOpacity={0.85}
              onPress={() => navigation.navigate(isAuthenticated ? 'BusinessForm' : 'Login', isAuthenticated ? { claimId: l.id, claimName: l.name } : undefined)}
            >
              <Ionicons name="storefront-outline" size={18} color={brand.main} />
              <Text style={styles.claimText}>Is this your business? Claim it to add photos, offers and get customer enquiries</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </ScrollView>

      <ReviewModal
        visible={editing}
        listingName={l.name}
        initial={me?.myReview}
        onClose={() => setEditing(false)}
        onSaved={async () => {
          setEditing(false);
          await reload();
        }}
        listingId={l.id}
      />
    </SafeAreaView>
  );
};

/** Bottom sheet to add, change or delete the user's rating and review. */
const ReviewModal = ({ visible, listingId, listingName, initial, onClose, onSaved }) => {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (visible) {
      setRating(initial?.rating || 0);
      setComment(initial?.comment || '');
      setErr('');
    }
  }, [visible, initial]);

  const save = async () => {
    if (!rating) return setErr('Tap the stars to rate.');
    setBusy(true);
    setErr('');
    try {
      await directoryApi.saveReview(listingId, rating, comment.trim());
      onSaved();
    } catch (e) {
      setErr(errorText(e, 'Could not save your review'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await directoryApi.deleteReview(listingId);
      onSaved();
    } catch (e) {
      setErr(errorText(e, 'Could not delete'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalWrap}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Rate {listingName}</Text>
          <View style={styles.starPick}>
            {[1, 2, 3, 4, 5].map((n) => (
              <TouchableOpacity key={n} onPress={() => setRating(n)} hitSlop={6}>
                <Ionicons name={n <= rating ? 'star' : 'star-outline'} size={36} color={STAR} style={{ marginHorizontal: 4 }} />
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.starHint}>{['Tap to rate', 'Poor', 'Not good', 'Okay', 'Good', 'Excellent'][rating]}</Text>
          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder="Share your experience (optional)"
            placeholderTextColor={colors.lightMuted}
            multiline
            maxLength={500}
            style={styles.input}
          />
          <Text style={styles.counter}>{comment.length}/500 · Your first name is shown with the review</Text>
          {err ? <Text style={styles.error}>{err}</Text> : null}
          <TouchableOpacity style={[styles.saveBtn, busy && { opacity: 0.6 }]} onPress={save} disabled={busy} activeOpacity={0.9}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>{initial ? 'Update review' : 'Post review'}</Text>}
          </TouchableOpacity>
          {initial ? (
            <TouchableOpacity onPress={remove} disabled={busy} style={{ padding: spacing.md }}>
              <Text style={[styles.link, { textAlign: 'center', color: colors.danger }]}>Delete my review</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export const Stars = ({ value = 0, size = 12 }) => (
  <View style={{ flexDirection: 'row' }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Ionicons key={n} name={n <= value ? 'star' : 'star-outline'} size={size} color={STAR} />
    ))}
  </View>
);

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
  error: { fontFamily: fontFamilies.medium, color: colors.danger, textAlign: 'center', margin: spacing.md },
  body: { padding: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 56, height: 56, borderRadius: 16, marginRight: spacing.md, backgroundColor: brand.soft },
  name: { fontFamily: fontFamilies.extraBold, fontSize: 19, color: colors.ink },
  badges: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  badge: { fontFamily: fontFamilies.bold, fontSize: 11, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginRight: 6, marginBottom: 4, overflow: 'hidden' },
  badgeRate: { color: '#FFFFFF', backgroundColor: '#15803D' },
  badgeOk: { color: '#15803D', backgroundColor: '#DCFCE7' },
  badgeTop: { color: '#92400E', backgroundColor: '#FEF3C7' },
  badgeOff: { color: colors.muted, backgroundColor: '#F1F5F9' },
  hint: { fontFamily: fontFamilies.medium, fontSize: 11, color: colors.lightMuted, marginTop: 6 },
  heartBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: brand.border },
  offer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF3C7', borderRadius: 10, padding: spacing.md, marginTop: spacing.md },
  offerText: { flex: 1, fontFamily: fontFamilies.bold, fontSize: 13.5, color: '#92400E', marginLeft: 8 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: spacing.lg },
  action: { alignItems: 'center', flex: 1 },
  actionIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontFamily: fontFamilies.semiBold, fontSize: 12, color: colors.ink, marginTop: 6 },
  quote: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.ink, borderRadius: radii.card, padding: spacing.md, marginBottom: spacing.md },
  quoteText: { flex: 1, fontFamily: fontFamilies.bold, fontSize: 14, color: '#FFFFFF', marginLeft: 10 },
  card: { backgroundColor: '#FFFFFF', borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.md, ...shadows.cardSoft },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 5 },
  rowText: { flex: 1, fontFamily: fontFamilies.medium, fontSize: 14, color: colors.ink, marginLeft: 8 },
  label: { fontFamily: fontFamilies.bold, fontSize: 13, color: colors.muted, marginBottom: 6 },
  about: { fontFamily: fontFamilies.regular, fontSize: 14, color: colors.ink, lineHeight: 21 },
  link: { fontFamily: fontFamilies.bold, fontSize: 13, color: brand.main },
  revHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  revTitle: { fontFamily: fontFamilies.bold, fontSize: 15, color: colors.ink },
  summary: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
  avgBox: { alignItems: 'center', width: 90, marginRight: spacing.md },
  avg: { fontFamily: fontFamilies.extraBold, fontSize: 32, color: colors.ink },
  avgCount: { fontFamily: fontFamilies.medium, fontSize: 11, color: colors.muted, marginTop: 2 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 2 },
  barLabel: { width: 12, fontFamily: fontFamilies.semiBold, fontSize: 11, color: colors.muted },
  barTrack: { flex: 1, height: 7, borderRadius: 4, backgroundColor: '#F1F5F9', marginLeft: 6, overflow: 'hidden' },
  barFill: { height: 7, backgroundColor: STAR, borderRadius: 4 },
  noRev: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.muted, paddingVertical: spacing.sm },
  review: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingVertical: spacing.md },
  reviewTop: { flexDirection: 'row', alignItems: 'center' },
  revAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: brand.tint, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  revAvatarText: { fontFamily: fontFamilies.bold, fontSize: 14, color: brand.main },
  revName: { fontFamily: fontFamilies.bold, fontSize: 13.5, color: colors.ink },
  revTime: { fontFamily: fontFamilies.medium, fontSize: 11, color: colors.lightMuted },
  revComment: { fontFamily: fontFamilies.regular, fontSize: 13.5, color: colors.ink, lineHeight: 20, marginTop: 6 },
  claim: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: brand.border, backgroundColor: brand.soft, borderRadius: radii.card, padding: spacing.lg,
  },
  claimText: { flex: 1, fontFamily: fontFamilies.semiBold, fontSize: 13, color: brand.dark, marginLeft: 8 },
  modalWrap: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: spacing.lg, paddingBottom: spacing.xl },
  sheetTitle: { fontFamily: fontFamilies.bold, fontSize: 16, color: colors.ink, textAlign: 'center' },
  starPick: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.md },
  starHint: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: colors.muted, textAlign: 'center', marginTop: 4, marginBottom: spacing.md },
  input: {
    minHeight: 90, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: radii.input, padding: spacing.md, textAlignVertical: 'top',
    fontFamily: fontFamilies.regular, fontSize: 14, color: colors.ink,
  },
  counter: { fontFamily: fontFamilies.medium, fontSize: 11, color: colors.lightMuted, marginTop: 4 },
  saveBtn: { backgroundColor: brand.main, borderRadius: radii.button, paddingVertical: 14, alignItems: 'center', marginTop: spacing.md },
  saveText: { fontFamily: fontFamilies.bold, fontSize: 15, color: '#FFFFFF' },
});

export default ListingDetailScreen;
