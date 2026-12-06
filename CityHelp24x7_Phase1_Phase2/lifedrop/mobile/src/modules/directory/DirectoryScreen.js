import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet, View, Text, TextInput, TouchableOpacity, FlatList, ScrollView, Linking, ActivityIndicator, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ScreenHeader from '../../components/ScreenHeader';
import { directoryApi, SECTION_ICON, isMobileNumber, mediaUrl, errorText, ratingText } from './directoryApi';
import { useLocation } from '../../hooks/useLocation';
import { getJson, setJson } from '../../utils/storage';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';

const brand = colors.brand;

export const callNumber = (listing, n) => {
  directoryApi.track(listing.id, 'CALL');
  Linking.openURL(`tel:${n}`);
};
export const openWhatsapp = (listing, n) => {
  directoryApi.track(listing.id, 'WHATSAPP');
  Linking.openURL(
    `https://wa.me/91${n}?text=${encodeURIComponent(`Hello ${listing.name}, I found you on MyCityZone (Raigarh City Directory).`)}`
  );
};
const RECENT_KEY = 'dir_recent_searches';

/** Filter chips shown above the results. */
const FILTERS = [
  { key: 'nearMe', label: 'Near me', icon: 'navigate' },
  { key: 'topRated', label: 'Top rated', icon: 'star' },
  { key: 'fourPlus', label: '4★ & above' },
  { key: 'openNow', label: 'Open now' },
  { key: 'verified', label: 'Verified' },
];

/** Small yellow "★ 4.3 (12)" badge. */
export const RatingBadge = ({ listing, style }) => {
  const r = ratingText(listing);
  if (!r) return null;
  return (
    <View style={[styles.rating, style]}>
      <Text style={styles.ratingText}>★ {r}</Text>
      <Text style={styles.ratingCount}>({listing.ratingCount})</Text>
    </View>
  );
};

export const waNumber = (l) => (isMobileNumber(l.whatsapp) ? l.whatsapp : isMobileNumber(l.phone) ? l.phone : null);

/**
 * Raigarh City Directory.
 *  - Nothing picked: "Launch your business" banner + sections with category tiles.
 *  - Category, area and/or search: listings (paged). Tap a card for photos, directions and share.
 */
export const DirectoryScreen = ({ navigation, route }) => {
  const [cats, setCats] = useState([]);
  const [areas, setAreas] = useState([]);
  const [categoryId, setCategoryId] = useState(route?.params?.categoryId || null);
  const [title, setTitle] = useState(route?.params?.title || null);
  const [mohalla, setMohalla] = useState(route?.params?.mohalla || '');
  const [q, setQ] = useState(route?.params?.q || '');
  const [query, setQuery] = useState(route?.params?.q || '');
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({});
  const [coords, setCoords] = useState(null);
  const [focused, setFocused] = useState(false);
  const [suggest, setSuggest] = useState(null);
  const [recent, setRecent] = useState([]);
  const reqId = useRef(0);
  const { requestLocation } = useLocation();

  useEffect(() => {
    directoryApi.categories().then(setCats).catch((e) => setError(errorText(e)));
    directoryApi.localities().then(setAreas).catch(() => {});
    getJson(RECENT_KEY).then((r) => Array.isArray(r) && setRecent(r)).catch(() => {});
  }, []);

  // Suggestions while typing (debounced)
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2 || text === query.trim()) {
      setSuggest(null);
      return undefined;
    }
    let alive = true;
    const t = setTimeout(() => {
      directoryApi.suggest(text).then((r) => alive && setSuggest(r)).catch(() => {});
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, query]);

  const remember = (text) => {
    const t = (text || '').trim();
    if (!t) return;
    const next = [t, ...recent.filter((r) => r.toLowerCase() !== t.toLowerCase())].slice(0, 8);
    setRecent(next);
    setJson(RECENT_KEY, next).catch(() => {});
  };

  const runSearch = (text) => {
    setQ(text);
    setQuery(text);
    setSuggest(null);
    remember(text);
  };

  const toggleFilter = async (key) => {
    if (key === 'nearMe' && !filters.nearMe) {
      const loc = coords || (await requestLocation());
      if (!loc) {
        setError('Allow location to see businesses near you.');
        return;
      }
      setCoords(loc);
      setError('');
      setFilters((f) => ({ ...f, nearMe: true, topRated: false }));
      return;
    }
    if (key === 'topRated' && !filters.topRated) {
      setFilters((f) => ({ ...f, topRated: true, nearMe: false }));
      return;
    }
    setFilters((f) => ({ ...f, [key]: !f[key] }));
  };

  const browsing = !categoryId && !query.trim() && !mohalla;
  // Opened as the Services bottom tab: there is nothing to go back to on the main page.
  const asTab = route?.name === 'Services';

  const load = useCallback(
    async (nextPage = 0) => {
      if (browsing) return;
      const id = ++reqId.current;
      setLoading(true);
      setError('');
      try {
        const res = await directoryApi.listings({
          categoryId,
          mohalla,
          q: query,
          page: nextPage,
          lat: coords?.latitude,
          lng: coords?.longitude,
          openNow: filters.openNow,
          verified: filters.verified,
          minRating: filters.fourPlus ? 4 : undefined,
          sort: filters.nearMe ? 'distance' : filters.topRated ? 'rating' : undefined,
        });
        if (id !== reqId.current) return;
        const content = res?.content || [];
        setItems((prev) => (nextPage === 0 ? content : [...prev, ...content]));
        setPage(nextPage);
        setTotal(res?.totalElements || 0);
        setHasMore(nextPage + 1 < (res?.totalPages || 0));
      } catch (e) {
        if (id === reqId.current) setError(errorText(e));
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    [browsing, categoryId, mohalla, query, filters, coords]
  );

  useEffect(() => {
    load(0);
  }, [load]);

  const sections = useMemo(() => {
    const map = {};
    cats.forEach((c) => {
      (map[c.section] = map[c.section] || []).push(c);
    });
    return Object.entries(map).sort((a, b) => b[1].reduce((s, c) => s + c.count, 0) - a[1].reduce((s, c) => s + c.count, 0));
  }, [cats]);

  const pickCategory = (c) => {
    setCategoryId(c.id);
    setTitle(c.name);
    setQ('');
    setQuery('');
    setSuggest(null);
  };

  const clearAll = () => {
    setCategoryId(null);
    setTitle(null);
    setMohalla('');
    setQ('');
    setQuery('');
    setItems([]);
    setFilters({});
  };

  const renderListing = ({ item }) => {
    const cover = item.photoUrls?.[0];
    const wa = waNumber(item);
    return (
      <TouchableOpacity style={styles.card} activeOpacity={0.92} onPress={() => navigation.navigate('ListingDetail', { id: item.id })}>
        {cover ? <Image source={{ uri: mediaUrl(cover) }} style={styles.cover} resizeMode="cover" /> : null}
        <View style={styles.cardBody}>
          <View style={styles.cardTop}>
            {item.logoUrl ? (
              <Image source={{ uri: mediaUrl(item.logoUrl) }} style={styles.logo} />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(item.name || '?').replace(/^(Mr\.|Dr\.)\s*/i, '').charAt(0)}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>
                {item.name}
                {item.verified ? '  ' : ''}
                {item.verified ? <Ionicons name="checkmark-circle" size={15} color={colors.success} /> : null}
              </Text>
              <Text style={styles.cat}>{item.categoryName}</Text>
              <View style={styles.metaRow}>
                <RatingBadge listing={item} />
                {item.distanceKm != null ? <Text style={styles.dist}>{Number(item.distanceKm).toFixed(1)} km</Text> : null}
              </View>
            </View>
            {item.featured ? <Text style={styles.top}>TOP</Text> : null}
          </View>
          {item.offer ? (
            <View style={styles.offer}>
              <Ionicons name="pricetag" size={13} color="#B45309" />
              <Text style={styles.offerText} numberOfLines={1}>{item.offer}</Text>
            </View>
          ) : null}
          {item.claimed ? (
            <Text style={[styles.openTag, !item.openNow && styles.closedTag]}>{item.openNow ? 'Open now' : 'Closed now'}</Text>
          ) : null}
          {item.mohalla || item.address ? (
            <View style={styles.row}>
              <Ionicons name="location-outline" size={14} color={colors.muted} />
              <Text style={styles.address} numberOfLines={2}>
                {item.mohalla ? <Text style={styles.area}>{item.mohalla}. </Text> : null}
                {item.address}
              </Text>
            </View>
          ) : null}
          {item.phone ? (
            <View style={styles.actions}>
              <TouchableOpacity style={[styles.btn, styles.btnCall]} activeOpacity={0.85} onPress={() => callNumber(item, item.phone)}>
                <Ionicons name="call" size={16} color="#FFFFFF" />
                <Text style={styles.btnTextLight}>Call {item.phone}</Text>
              </TouchableOpacity>
              {wa ? (
                <TouchableOpacity style={[styles.btn, styles.btnWa]} activeOpacity={0.85} onPress={() => openWhatsapp(item, wa)}>
                  <Ionicons name="logo-whatsapp" size={16} color="#15803D" />
                  <Text style={styles.btnTextWa}>WhatsApp</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <Text style={styles.noPhone}>No phone number listed</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const areaChips = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.areaBar} contentContainerStyle={styles.areaBarIn}>
      {[{ id: 0, name: '' }, ...areas].map((a) => {
        const on = mohalla === a.name;
        return (
          <TouchableOpacity key={a.id} onPress={() => setMohalla(a.name)} style={[styles.areaChip, on && styles.areaChipOn]} activeOpacity={0.8}>
            {a.id === 0 ? <Ionicons name="location" size={13} color={on ? '#FFFFFF' : brand.main} style={{ marginRight: 4 }} /> : null}
            <Text style={[styles.areaChipText, on && styles.areaChipTextOn]}>{a.name || 'All areas'}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title={title || (mohalla ? mohalla : asTab ? 'Services' : 'City Directory')}
        subtitle="Raigarh, Chhattisgarh"
        showBack={!(asTab && browsing)}
        onBack={() => (browsing ? navigation.goBack() : clearAll())}
        rightComponent={
          <TouchableOpacity onPress={() => navigation.navigate('SavedListings')} style={styles.savedBtn} hitSlop={8}>
            <Ionicons name="heart-outline" size={20} color={brand.main} />
          </TouchableOpacity>
        }
      />
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.lightMuted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          onSubmitEditing={() => runSearch(q)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 200)}
          placeholder={title ? `Search in ${title}` : 'Search name, area or service'}
          placeholderTextColor={colors.lightMuted}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {q ? (
          <TouchableOpacity onPress={() => { setQ(''); setQuery(''); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={18} color={colors.lightMuted} />
          </TouchableOpacity>
        ) : null}
      </View>
      {focused && suggest && (suggest.categories.length || suggest.listings.length || suggest.areas.length) ? (
        <View style={styles.suggestBox}>
          {suggest.categories.map((c) => (
            <TouchableOpacity key={`c${c.id}`} style={styles.suggestRow} onPress={() => pickCategory(c)}>
              <Ionicons name="grid-outline" size={16} color={brand.main} />
              <Text style={styles.suggestText}>{c.name}</Text>
              <Text style={styles.suggestHint}>{c.count}</Text>
            </TouchableOpacity>
          ))}
          {suggest.listings.map((l) => (
            <TouchableOpacity key={`l${l.id}`} style={styles.suggestRow} onPress={() => { remember(l.name); navigation.navigate('ListingDetail', { id: l.id }); }}>
              <Ionicons name="storefront-outline" size={16} color={colors.muted} />
              <Text style={styles.suggestText} numberOfLines={1}>{l.name}</Text>
              <Text style={styles.suggestHint} numberOfLines={1}>{[l.categoryName, l.mohalla].filter(Boolean).join(' · ')}</Text>
            </TouchableOpacity>
          ))}
          {suggest.areas.map((a) => (
            <TouchableOpacity key={`a${a}`} style={styles.suggestRow} onPress={() => { setMohalla(a); setQ(''); setQuery(''); setSuggest(null); }}>
              <Ionicons name="location-outline" size={16} color={colors.muted} />
              <Text style={styles.suggestText}>{a}</Text>
              <Text style={styles.suggestHint}>Area</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.suggestRow} onPress={() => runSearch(q)}>
            <Ionicons name="search" size={16} color={colors.muted} />
            <Text style={styles.suggestText}>Search "{q.trim()}"</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {focused && !q && recent.length ? (
        <View style={styles.suggestBox}>
          <Text style={styles.suggestHead}>Recent searches</Text>
          {recent.map((r) => (
            <TouchableOpacity key={r} style={styles.suggestRow} onPress={() => runSearch(r)}>
              <Ionicons name="time-outline" size={16} color={colors.muted} />
              <Text style={styles.suggestText}>{r}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      {areas.length ? areaChips : null}
      {!browsing ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.areaBar} contentContainerStyle={styles.areaBarIn}>
          {FILTERS.map((f) => {
            const on = !!filters[f.key];
            return (
              <TouchableOpacity key={f.key} onPress={() => toggleFilter(f.key)} style={[styles.filterChip, on && styles.filterChipOn]} activeOpacity={0.8}>
                {f.icon ? <Ionicons name={f.icon} size={12} color={on ? '#FFFFFF' : colors.ink} style={{ marginRight: 4 }} /> : null}
                <Text style={[styles.areaChipText, on && styles.areaChipTextOn]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {browsing ? (
        <ScrollView contentContainerStyle={styles.content}>
          <TouchableOpacity style={styles.launch} activeOpacity={0.9} onPress={() => navigation.navigate('Business')}>
            <View style={styles.launchIcon}>
              <Ionicons name="storefront" size={22} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.launchTitle}>Own a business in Raigarh?</Text>
              <Text style={styles.launchSub}>List it free with photos. Customers call you directly.</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          {sections.map(([section, list]) => (
            <View key={section} style={styles.section}>
              <View style={styles.sectionHead}>
                <Ionicons name={SECTION_ICON[section] || 'storefront'} size={18} color={brand.main} />
                <Text style={styles.sectionTitle}>{section}</Text>
              </View>
              <View style={styles.chips}>
                {list.map((c) => (
                  <TouchableOpacity key={c.id} style={styles.chip} activeOpacity={0.8} onPress={() => pickCategory(c)}>
                    <Text style={styles.chipText}>{c.name}</Text>
                    <Text style={styles.chipCount}>{c.count}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}
          {!cats.length && !error ? <ActivityIndicator color={brand.main} style={{ marginTop: spacing.xxxl }} /> : null}
          <Text style={styles.note}>Please call to confirm timings and prices before you visit.</Text>
        </ScrollView>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => String(i.id)}
          renderItem={renderListing}
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            !loading || items.length ? (
              <View>
                {categoryId ? (
                  <TouchableOpacity
                    style={styles.quote}
                    activeOpacity={0.9}
                    onPress={() => navigation.navigate('Enquiry', { categoryId, title, mohalla })}
                  >
                    <Ionicons name="chatbubbles" size={20} color="#FFFFFF" />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.quoteTitle}>Get best price</Text>
                      <Text style={styles.quoteSub}>Tell {title} businesses what you need. They will call you.</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                ) : null}
                <Text style={styles.resultCount}>
                  {total} result{total === 1 ? '' : 's'}
                  {filters.nearMe ? ' · nearest first (businesses with a map pin)' : filters.topRated ? ' · best rated first' : ''}
                </Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator color={brand.main} style={{ marginTop: spacing.xxxl }} />
            ) : (
              <Text style={styles.empty}>Nothing found. Try another word or area.</Text>
            )
          }
          onEndReached={() => hasMore && !loading && load(page + 1)}
          onEndReachedThreshold={0.4}
          ListFooterComponent={loading && items.length ? <ActivityIndicator color={brand.main} style={{ margin: spacing.lg }} /> : null}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: brand.border,
  },
  searchInput: { flex: 1, paddingVertical: 11, marginLeft: 8, fontFamily: fontFamilies.medium, fontSize: 14, color: colors.ink },
  areaBar: { flexGrow: 0, flexShrink: 0, marginBottom: spacing.sm },
  areaBarIn: { paddingHorizontal: spacing.lg },
  areaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
  },
  areaChipOn: { backgroundColor: brand.main, borderColor: brand.main },
  areaChipText: { fontFamily: fontFamilies.semiBold, fontSize: 12, color: colors.ink },
  areaChipTextOn: { color: '#FFFFFF' },
  content: { padding: spacing.lg, paddingBottom: 120 },
  error: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.danger, textAlign: 'center', marginVertical: spacing.sm },
  launch: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: brand.main,
    borderRadius: radii.card,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.brandGlow,
  },
  launchIcon: {
    width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', marginRight: spacing.md,
  },
  launchTitle: { fontFamily: fontFamilies.extraBold, fontSize: 15, color: '#FFFFFF' },
  launchSub: { fontFamily: fontFamilies.medium, fontSize: 12, color: '#FEE2E2', marginTop: 2 },
  section: { marginBottom: spacing.lg },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  sectionTitle: { fontFamily: fontFamilies.bold, fontSize: 16, color: colors.ink, marginLeft: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: brand.border,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    marginBottom: 8,
  },
  chipText: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: colors.ink },
  chipCount: {
    fontFamily: fontFamilies.bold,
    fontSize: 11,
    color: brand.main,
    backgroundColor: brand.tint,
    borderRadius: 8,
    paddingHorizontal: 6,
    marginLeft: 6,
    overflow: 'hidden',
  },
  note: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: spacing.md },
  resultCount: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: colors.muted, marginBottom: spacing.sm },
  empty: { fontFamily: fontFamilies.medium, fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: spacing.xxxl },
  card: { backgroundColor: '#FFFFFF', borderRadius: radii.card, marginBottom: spacing.md, overflow: 'hidden', ...shadows.cardSoft },
  cover: { width: '100%', height: 140, backgroundColor: brand.soft },
  cardBody: { padding: spacing.lg },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 44, height: 44, borderRadius: 14, marginRight: spacing.md, backgroundColor: brand.soft },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: brand.tint,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  avatarText: { fontFamily: fontFamilies.extraBold, fontSize: 18, color: brand.main },
  name: { fontFamily: fontFamilies.bold, fontSize: 15, color: colors.ink },
  cat: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, marginTop: 2 },
  top: {
    fontFamily: fontFamilies.extraBold, fontSize: 10, color: '#92400E', backgroundColor: '#FEF3C7', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden',
  },
  openTag: {
    alignSelf: 'flex-start', fontFamily: fontFamilies.bold, fontSize: 11, color: '#15803D', backgroundColor: '#DCFCE7', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginTop: spacing.sm, overflow: 'hidden',
  },
  closedTag: { color: colors.muted, backgroundColor: '#F1F5F9' },
  row: { flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.sm },
  address: { flex: 1, fontFamily: fontFamilies.medium, fontSize: 13, color: colors.muted, marginLeft: 4 },
  area: { fontFamily: fontFamilies.bold, color: colors.ink },
  actions: { flexDirection: 'row', marginTop: spacing.md },
  btn: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12, marginRight: 8 },
  btnCall: { backgroundColor: brand.main },
  btnWa: { backgroundColor: '#DCFCE7' },
  btnTextLight: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: '#FFFFFF', marginLeft: 6 },
  btnTextWa: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: '#15803D', marginLeft: 6 },
  savedBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: brand.border },
  suggestBox: {
    backgroundColor: '#FFFFFF', marginHorizontal: spacing.lg, marginTop: -4, marginBottom: spacing.sm, borderRadius: radii.input,
    borderWidth: 1, borderColor: brand.border, paddingVertical: 4, ...shadows.cardSoft,
  },
  suggestHead: { fontFamily: fontFamilies.bold, fontSize: 12, color: colors.muted, paddingHorizontal: spacing.md, paddingTop: 6 },
  suggestRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: spacing.md },
  suggestText: { flexShrink: 1, fontFamily: fontFamilies.semiBold, fontSize: 14, color: colors.ink, marginLeft: 10 },
  suggestHint: { flex: 1, textAlign: 'right', fontFamily: fontFamilies.medium, fontSize: 12, color: colors.lightMuted, marginLeft: 8 },
  filterChip: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#F1F5F9', borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8,
  },
  filterChipOn: { backgroundColor: colors.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  rating: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#15803D', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1, marginRight: 8 },
  ratingText: { fontFamily: fontFamilies.bold, fontSize: 11.5, color: '#FFFFFF' },
  ratingCount: { fontFamily: fontFamilies.medium, fontSize: 11, color: '#DCFCE7', marginLeft: 3 },
  dist: { fontFamily: fontFamilies.semiBold, fontSize: 12, color: colors.muted },
  offer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF3C7', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, marginTop: spacing.sm },
  offerText: { flex: 1, fontFamily: fontFamilies.semiBold, fontSize: 12.5, color: '#92400E', marginLeft: 6 },
  quote: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.ink, borderRadius: radii.card, padding: spacing.md, marginBottom: spacing.md },
  quoteTitle: { fontFamily: fontFamilies.bold, fontSize: 14.5, color: '#FFFFFF' },
  quoteSub: { fontFamily: fontFamilies.medium, fontSize: 12, color: '#CBD5E1', marginTop: 2 },
  noPhone: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.lightMuted, marginTop: spacing.sm },
});

export default DirectoryScreen;
