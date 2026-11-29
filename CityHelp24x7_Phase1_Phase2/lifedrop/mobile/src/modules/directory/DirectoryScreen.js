import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet, View, Text, TextInput, TouchableOpacity, FlatList, ScrollView, Linking, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ScreenHeader from '../../components/ScreenHeader';
import { directoryApi, SECTION_ICON, isMobileNumber } from './directoryApi';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';

const brand = colors.brand;

const errorText = (e) =>
  !e?.response ? 'Server is waking up or unreachable. Pull to retry in a minute.' : e.response.data?.message || 'Could not load.';

/**
 * Raigarh City Directory.
 *  - No category and no search: sections with category tiles.
 *  - Category and/or search: listings with Call and WhatsApp buttons (paged).
 */
export const DirectoryScreen = ({ navigation, route }) => {
  const [cats, setCats] = useState([]);
  const [categoryId, setCategoryId] = useState(route?.params?.categoryId || null);
  const [title, setTitle] = useState(route?.params?.title || null);
  const [q, setQ] = useState(route?.params?.q || '');
  const [query, setQuery] = useState(route?.params?.q || '');
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  useEffect(() => {
    directoryApi.categories().then(setCats).catch((e) => setError(errorText(e)));
  }, []);

  const browsing = !categoryId && !query.trim();

  const load = useCallback(
    async (nextPage = 0) => {
      if (browsing) return;
      const id = ++reqId.current;
      setLoading(true);
      setError('');
      try {
        const res = await directoryApi.listings({ categoryId, q: query, page: nextPage });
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
    [browsing, categoryId, query]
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
  };

  const clearAll = () => {
    setCategoryId(null);
    setTitle(null);
    setQ('');
    setQuery('');
    setItems([]);
  };

  const call = (n) => Linking.openURL(`tel:${n}`);
  const whatsapp = (n, name) =>
    Linking.openURL(`https://wa.me/91${n}?text=${encodeURIComponent(`Hello ${name}, I found you on MyCityZone (Raigarh City Directory).`)}`);

  const renderListing = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(item.name || '?').replace(/^(Mr\.|Dr\.)\s*/i, '').charAt(0)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.cat}>{item.categoryName}</Text>
        </View>
        {item.verified ? <Ionicons name="checkmark-circle" size={18} color={colors.success} /> : null}
      </View>
      {item.address ? (
        <View style={styles.row}>
          <Ionicons name="location-outline" size={14} color={colors.muted} />
          <Text style={styles.address}>{item.address}</Text>
        </View>
      ) : null}
      {item.phone ? (
        <View style={styles.actions}>
          <TouchableOpacity style={[styles.btn, styles.btnCall]} activeOpacity={0.85} onPress={() => call(item.phone)}>
            <Ionicons name="call" size={16} color="#FFFFFF" />
            <Text style={styles.btnTextLight}>Call {item.phone}</Text>
          </TouchableOpacity>
          {isMobileNumber(item.phone) ? (
            <TouchableOpacity style={[styles.btn, styles.btnWa]} activeOpacity={0.85} onPress={() => whatsapp(item.phone, item.name)}>
              <Ionicons name="logo-whatsapp" size={16} color="#15803D" />
              <Text style={styles.btnTextWa}>WhatsApp</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <Text style={styles.noPhone}>No phone number listed</Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title={title || 'City Directory'}
        subtitle="Raigarh, Chhattisgarh"
        showBack
        onBack={() => (browsing ? navigation.goBack() : clearAll())}
      />
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.lightMuted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          onSubmitEditing={() => setQuery(q)}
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

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {browsing ? (
        <ScrollView contentContainerStyle={styles.content}>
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
          <Text style={styles.note}>
            Listings come from the Raigarh city directory. Please call to confirm details. Own a business? Register as a
            provider from the Services tab.
          </Text>
        </ScrollView>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => String(i.id)}
          renderItem={renderListing}
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            !loading || items.length ? <Text style={styles.resultCount}>{total} result{total === 1 ? '' : 's'}</Text> : null
          }
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator color={brand.main} style={{ marginTop: spacing.xxxl }} />
            ) : (
              <Text style={styles.empty}>Nothing found. Try another word.</Text>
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
  content: { padding: spacing.lg, paddingBottom: 120 },
  error: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.danger, textAlign: 'center', marginVertical: spacing.sm },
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
  card: { backgroundColor: '#FFFFFF', borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.md, ...shadows.cardSoft },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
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
  row: { flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.sm },
  address: { flex: 1, fontFamily: fontFamilies.medium, fontSize: 13, color: colors.muted, marginLeft: 4 },
  actions: { flexDirection: 'row', marginTop: spacing.md },
  btn: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12, marginRight: 8 },
  btnCall: { backgroundColor: brand.main },
  btnWa: { backgroundColor: '#DCFCE7' },
  btnTextLight: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: '#FFFFFF', marginLeft: 6 },
  btnTextWa: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: '#15803D', marginLeft: 6 },
  noPhone: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.lightMuted, marginTop: spacing.sm },
});

export default DirectoryScreen;
