import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Linking, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import facilityApi from '../api/facilityApi';
import { colors } from '../theme/colors';
import { fontFamilies } from '../theme/typography';
import { spacing, radii } from '../theme/spacing';
import Card from './Card';

const SHOW = 3;

const directions = (b) => {
  const dest = b.latitude != null && b.longitude != null ? `${b.latitude},${b.longitude}` : `${b.name}, ${b.address || ''}`;
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`).catch(() => {});
};

/**
 * Shown after a requester and donor connect: the blood banks closest to the patient,
 * where the donor can give blood for this patient. Data comes from the admin-managed
 * facilities list (type BLOOD_BANK), nearest first.
 */
export const NearbyBloodBanksCard = ({ latitude, longitude, forDonor = false }) => {
  const navigation = useNavigation();
  const [banks, setBanks] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    facilityApi
      .search({ type: 'BLOOD_BANK', lat: latitude ?? undefined, lng: longitude ?? undefined, size: SHOW })
      .then((res) => alive && setBanks(res?.content || []))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [latitude, longitude]);

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons name="water" size={18} color={colors.primaryRed} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Nearby blood banks</Text>
          <Text style={styles.sub}>
            {forDonor
              ? 'You can also donate at a blood bank for this patient. Tell them the patient name and hospital.'
              : 'Your donor can also give blood at a blood bank for your patient. Share the patient name and hospital with them.'}
          </Text>
        </View>
      </View>

      {banks === null && !failed ? (
        <ActivityIndicator color={colors.primaryRed} style={{ marginVertical: spacing.md }} />
      ) : failed || banks.length === 0 ? (
        <Text style={styles.empty}>
          {failed ? 'Could not load blood banks right now.' : 'No blood bank is listed near this place yet.'}
        </Text>
      ) : (
        banks.map((b) => (
          <View key={String(b.id)} style={styles.row}>
            <TouchableOpacity
              style={{ flex: 1 }}
              activeOpacity={0.7}
              onPress={() => navigation.navigate('FacilityDetail', { id: b.id, facility: b })}
            >
              <Text style={styles.name} numberOfLines={1}>{b.name}</Text>
              <Text style={styles.addr} numberOfLines={1}>{b.address}</Text>
              <View style={styles.meta}>
                {b.distanceKm != null ? <Text style={styles.dist}>{Number(b.distanceKm).toFixed(1)} km away</Text> : null}
                {b.open24x7 ? <Text style={styles.badge}>24x7</Text> : null}
              </View>
            </TouchableOpacity>
            {b.phone ? (
              <TouchableOpacity style={[styles.btn, styles.callBtn]} onPress={() => Linking.openURL(`tel:${b.phone}`)} hitSlop={6}>
                <Ionicons name="call" size={16} color="#FFF" />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity style={[styles.btn, styles.dirBtn]} onPress={() => directions(b)} hitSlop={6}>
              <Ionicons name="navigate" size={16} color="#FFF" />
            </TouchableOpacity>
          </View>
        ))
      )}

      <TouchableOpacity
        style={styles.seeAll}
        activeOpacity={0.7}
        onPress={() => navigation.navigate('FacilitiesList', { type: 'BLOOD_BANK' })}
      >
        <Text style={styles.seeAllText}>See all blood banks & hospitals</Text>
        <Ionicons name="chevron-forward" size={15} color={colors.primaryRed} />
      </TouchableOpacity>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg, padding: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.sm },
  headerIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.softPink,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  title: { fontFamily: fontFamilies.bold, fontSize: 15, color: colors.ink },
  sub: { fontFamily: fontFamilies.regular, fontSize: 12.5, color: colors.muted, marginTop: 2, lineHeight: 18 },
  empty: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.muted, marginVertical: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  name: { fontFamily: fontFamilies.bold, fontSize: 14, color: colors.navyDark },
  addr: { fontFamily: fontFamilies.regular, fontSize: 12, color: colors.muted, marginTop: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  dist: { fontFamily: fontFamilies.semiBold, fontSize: 11.5, color: colors.primaryRed, marginRight: 8 },
  badge: {
    fontFamily: fontFamilies.bold,
    fontSize: 10.5,
    color: '#16A34A',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    overflow: 'hidden',
  },
  btn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.sm },
  callBtn: { backgroundColor: '#16A34A' },
  dirBtn: { backgroundColor: colors.info || '#2563EB' },
  seeAll: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingTop: spacing.md },
  seeAllText: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: colors.primaryRed, marginRight: 2 },
});

export default NearbyBloodBanksCard;
