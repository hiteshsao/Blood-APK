import React from 'react';
import { View, Text, TouchableOpacity, Linking, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { fontFamilies } from '../theme/typography';

export const openInGoogleMaps = (lat, lng) => {
  if (lat == null || lng == null) return;
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`).catch(() => {});
};

/** Shown in place of the map when it cannot load (no internet). Fills its parent container. */
export const MapFallback = ({ latitude, longitude, message = 'Map could not load', onRetry }) => (
  <View style={styles.box}>
    <Ionicons name="map-outline" size={30} color={colors.brand.main} />
    <Text style={styles.text}>{message}</Text>
    {onRetry ? (
      <TouchableOpacity style={styles.retry} activeOpacity={0.8} onPress={onRetry}>
        <Ionicons name="refresh" size={14} color={colors.brand.main} />
        <Text style={styles.retryText}>Try again</Text>
      </TouchableOpacity>
    ) : null}
    {latitude != null && longitude != null ? (
      <TouchableOpacity
        style={styles.btn}
        activeOpacity={0.8}
        onPress={() => openInGoogleMaps(latitude, longitude)}
      >
        <Ionicons name="navigate-outline" size={15} color="#FFFFFF" />
        <Text style={styles.btnText}>Open in Google Maps</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  box: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.brand.soft,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  text: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    color: colors.muted,
    marginTop: 6,
    marginBottom: 10,
    textAlign: 'center',
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brand.main,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  retry: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  retryText: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    color: colors.brand.main,
    marginLeft: 4,
  },
  btnText: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
    marginLeft: 6,
  },
});
