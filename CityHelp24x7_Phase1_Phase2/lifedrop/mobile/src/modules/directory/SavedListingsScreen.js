import React, { useCallback, useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import ScreenHeader from '../../components/ScreenHeader';
import { directoryApi, errorText } from './directoryApi';
import { RatingBadge } from './DirectoryScreen';
import { formatTimeAgo } from '../../utils/formatters';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';

const brand = colors.brand;

/** The user's saved businesses and the "get best price" enquiries they sent. */
export const SavedListingsScreen = ({ navigation }) => {
  const [tab, setTab] = useState('saved');
  const [saved, setSaved] = useState(null);
  const [enquiries, setEnquiries] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [s, e] = await Promise.all([directoryApi.favorites(), directoryApi.myEnquiries()]);
      setSaved(s);
      setEnquiries(e);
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

  const data = tab === 'saved' ? saved : enquiries;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="Saved" subtitle="City Directory" showBack onBack={() => navigation.goBack()} />
      <View style={styles.tabs}>
        {[
          ['saved', 'Saved businesses'],
          ['enquiries', 'My enquiries'],
        ].map(([k, label]) => (
          <TouchableOpacity key={k} style={[styles.tab, tab === k && styles.tabOn]} onPress={() => setTab(k)}>
            <Text style={[styles.tabText, tab === k && styles.tabTextOn]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {data === null && !error ? (
        <ActivityIndicator color={brand.main} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={data || []}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name={tab === 'saved' ? 'heart-outline' : 'chatbubbles-outline'} size={36} color={colors.lightMuted} />
              <Text style={styles.emptyText}>
                {tab === 'saved'
                  ? 'Tap the heart on any business to save it here.'
                  : 'Use "Get best price" in a category or on a business to get calls from businesses.'}
              </Text>
            </View>
          }
          renderItem={({ item }) =>
            tab === 'saved' ? (
              <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={() => navigation.navigate('ListingDetail', { id: item.id })}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.sub}>{[item.categoryName, item.mohalla].filter(Boolean).join(' · ')}</Text>
                  <View style={{ flexDirection: 'row', marginTop: 4 }}>
                    <RatingBadge listing={item} />
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.lightMuted} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.card}
                activeOpacity={item.listingId ? 0.9 : 1}
                onPress={() => item.listingId && navigation.navigate('ListingDetail', { id: item.listingId })}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.listingName || item.categoryName || 'Enquiry'}</Text>
                  <Text style={styles.msg} numberOfLines={3}>{item.message}</Text>
                  <Text style={styles.sub}>
                    Sent to {item.sentTo} business{item.sentTo === 1 ? '' : 'es'} · {formatTimeAgo(item.createdAt)}
                  </Text>
                </View>
              </TouchableOpacity>
            )
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  tabs: { flexDirection: 'row', marginHorizontal: spacing.lg, backgroundColor: '#F1F5F9', borderRadius: radii.button, padding: 4 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radii.button - 2 },
  tabOn: { backgroundColor: '#FFFFFF' },
  tabText: { fontFamily: fontFamilies.bold, fontSize: 13, color: colors.muted },
  tabTextOn: { color: brand.main },
  error: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.danger, textAlign: 'center', margin: spacing.md },
  content: { padding: spacing.lg, paddingBottom: 80 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.md, ...shadows.cardSoft },
  name: { fontFamily: fontFamilies.bold, fontSize: 15, color: colors.ink },
  sub: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, marginTop: 4 },
  msg: { fontFamily: fontFamilies.regular, fontSize: 13.5, color: colors.ink, marginTop: 4, lineHeight: 19 },
  empty: { alignItems: 'center', marginTop: 60, paddingHorizontal: spacing.xl },
  emptyText: { fontFamily: fontFamilies.medium, fontSize: 13.5, color: colors.muted, textAlign: 'center', marginTop: spacing.md },
});

export default SavedListingsScreen;
