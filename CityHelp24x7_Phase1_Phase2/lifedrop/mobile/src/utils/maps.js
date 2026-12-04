import React from 'react';
import { Platform, View, Text, TouchableOpacity, Linking, StyleSheet } from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { fontFamilies } from '../theme/typography';

/**
 * Android crashes when MapView renders without a Google Maps API key in the manifest.
 * app.config.js sets extra.mapsEnabled only when GOOGLE_MAPS_API_KEY is given at build time.
 */
export const mapsEnabled =
  Platform.OS !== 'android' || Constants.expoConfig?.extra?.mapsEnabled === true;

export const openInGoogleMaps = (lat, lng) => {
  if (lat == null || lng == null) return;
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`).catch(() => {});
};

/** Shown in place of the map when maps are off. Fills its parent container. */
export const MapFallback = ({ latitude, longitude, message = 'Map will appear here soon' }) => (
  <View style={styles.box}>
    <Ionicons name="map-outline" size={30} color={colors.brand.main} />
    <Text style={styles.text}>{message}</Text>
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
  btnText: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
    marginLeft: 6,
  },
});
