import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { fontFamilies } from '../theme/typography';
import { radii, spacing } from '../theme/spacing';

export const REQUEST_TYPES = [
  { key: 'BLOOD', label: 'Blood', icon: 'water', hint: 'Whole blood. Donors can give every 90 days.' },
  { key: 'PLATELETS', label: 'Platelets', icon: 'flask', hint: 'For dengue, cancer care, surgery. Goes only to platelet donors.' },
];

export const typeLabel = (t) => (t === 'PLATELETS' ? 'Platelets' : 'Blood');

/** Blood / Platelets segmented switch. */
export const RequestTypeToggle = ({ value, onChange }) => {
  const current = REQUEST_TYPES.find((t) => t.key === value) || REQUEST_TYPES[0];
  return (
    <View>
      <View style={styles.row}>
        {REQUEST_TYPES.map((t) => {
          const on = t.key === current.key;
          return (
            <TouchableOpacity key={t.key} style={[styles.seg, on && styles.segOn]} onPress={() => onChange(t.key)} activeOpacity={0.85}>
              <Ionicons name={t.icon} size={17} color={on ? colors.brand.main : colors.muted} />
              <Text style={[styles.segText, on && styles.segTextOn]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={styles.hint}>{current.hint}</Text>
    </View>
  );
};

/** Small pill shown on request cards. */
export const RequestTypeBadge = ({ type }) =>
  type === 'PLATELETS' ? (
    <View style={styles.badge}>
      <Ionicons name="flask" size={11} color="#7C3AED" />
      <Text style={styles.badgeText}>Platelets</Text>
    </View>
  ) : null;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: radii.button, padding: 4, marginTop: spacing.xs },
  seg: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: radii.button - 2 },
  segOn: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.brand.border },
  segText: { fontFamily: fontFamilies.bold, fontSize: 13, color: colors.muted, marginLeft: 6 },
  segTextOn: { color: colors.brand.main },
  hint: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, marginTop: 8 },
  badge: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: '#EDE9FE', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2,
  },
  badgeText: { fontFamily: fontFamilies.bold, fontSize: 11, color: '#7C3AED', marginLeft: 3 },
});

export default RequestTypeToggle;
