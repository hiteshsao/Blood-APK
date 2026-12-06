import React, { useCallback, useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, FlatList, ActivityIndicator, RefreshControl, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import ScreenHeader from '../../components/ScreenHeader';
import { businessApi, errorText, isMobileNumber } from './directoryApi';
import { formatTimeAgo } from '../../utils/formatters';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';

const brand = colors.brand;

/** Business owner: customer enquiries ("get best price") with Call / WhatsApp back. Opening marks them seen. */
export const LeadsScreen = ({ navigation }) => {
  const [leads, setLeads] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setLeads(await businessApi.leads());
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

  const whatsapp = (lead) => {
    const text = `Hello ${lead.customerName}, this is about your enquiry on MyCityZone: "${lead.message}"`;
    Linking.openURL(`https://wa.me/91${lead.customerPhone}?text=${encodeURIComponent(text)}`);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="Customer enquiries" subtitle="Call them back quickly to win the job" showBack onBack={() => navigation.goBack()} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {leads === null && !error ? (
        <ActivityIndicator color={brand.main} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={leads || []}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="chatbubbles-outline" size={36} color={colors.lightMuted} />
              <Text style={styles.emptyText}>No enquiries yet. Customers who tap "Get best price" in your category will show here.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={[styles.card, !item.seen && styles.cardNew]}>
              <View style={styles.top}>
                <Text style={styles.name}>{item.customerName}</Text>
                {!item.seen ? <Text style={styles.newTag}>NEW</Text> : null}
                <Text style={styles.time}>{formatTimeAgo(item.createdAt)}</Text>
              </View>
              <Text style={styles.msg}>{item.message}</Text>
              <Text style={styles.meta}>
                {[item.direct ? 'Asked you directly' : `Asked ${item.categoryName || 'your category'}`, item.mohalla].filter(Boolean).join(' · ')}
              </Text>
              <View style={styles.actions}>
                <TouchableOpacity style={[styles.btn, { backgroundColor: brand.main }]} onPress={() => Linking.openURL(`tel:${item.customerPhone}`)}>
                  <Ionicons name="call" size={15} color="#FFFFFF" />
                  <Text style={styles.btnText}>Call {item.customerPhone}</Text>
                </TouchableOpacity>
                {isMobileNumber(item.customerPhone) ? (
                  <TouchableOpacity style={[styles.btn, { backgroundColor: '#DCFCE7' }]} onPress={() => whatsapp(item)}>
                    <Ionicons name="logo-whatsapp" size={15} color="#15803D" />
                    <Text style={[styles.btnText, { color: '#15803D' }]}>WhatsApp</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  error: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.danger, textAlign: 'center', margin: spacing.md },
  content: { padding: spacing.lg, paddingBottom: 80 },
  card: { backgroundColor: '#FFFFFF', borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.md, ...shadows.cardSoft },
  cardNew: { borderLeftWidth: 4, borderLeftColor: brand.main },
  top: { flexDirection: 'row', alignItems: 'center' },
  name: { fontFamily: fontFamilies.bold, fontSize: 15, color: colors.ink },
  newTag: { fontFamily: fontFamilies.bold, fontSize: 10, color: '#FFFFFF', backgroundColor: brand.main, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1, marginLeft: 8, overflow: 'hidden' },
  time: { flex: 1, textAlign: 'right', fontFamily: fontFamilies.medium, fontSize: 11.5, color: colors.lightMuted },
  msg: { fontFamily: fontFamilies.regular, fontSize: 14, color: colors.ink, lineHeight: 20, marginTop: 6 },
  meta: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, marginTop: 6 },
  actions: { flexDirection: 'row', marginTop: spacing.md },
  btn: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12, marginRight: 8 },
  btnText: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: '#FFFFFF', marginLeft: 6 },
  empty: { alignItems: 'center', marginTop: 60, paddingHorizontal: spacing.xl },
  emptyText: { fontFamily: fontFamilies.medium, fontSize: 13.5, color: colors.muted, textAlign: 'center', marginTop: spacing.md },
});

export default LeadsScreen;
