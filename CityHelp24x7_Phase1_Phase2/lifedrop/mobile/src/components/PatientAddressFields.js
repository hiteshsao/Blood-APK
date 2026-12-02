import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { directoryApi } from '../modules/directory/directoryApi';
import { PickerModal } from '../modules/directory/BusinessFormScreen';
import facilityApi from '../api/facilityApi';
import { colors } from '../theme/colors';
import { fontFamilies } from '../theme/typography';
import { radii, spacing } from '../theme/spacing';

const OTHER = 'Other (type below)';

export const EMPTY_ADDRESS = { mohalla: '', hospital: '', addressLine: '', landmark: '' };

/** Returns an error message, or null when the address is good enough to send. */
export const addressError = (a) => {
  if (!a?.mohalla?.trim()) return "Choose the patient's mohalla / area.";
  if (!a?.hospital?.trim() && !a?.addressLine?.trim()) return 'Add the hospital name or the house / street.';
  return null;
};

export const addressPayload = (a) => ({
  mohalla: a.mohalla.trim(),
  hospital: a.hospital.trim() || undefined,
  addressLine: a.addressLine.trim() || undefined,
  landmark: a.landmark.trim() || undefined,
});

/**
 * Patient address, Raigarh style: mohalla from the list (or typed), hospital from the list
 * (or typed), house / street and a landmark. Donors see mohalla and hospital first;
 * house and landmark only after they accept.
 */
export const PatientAddressFields = ({ value, onChange }) => {
  const [areas, setAreas] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [picker, setPicker] = useState(null);
  const [otherArea, setOtherArea] = useState(false);
  const [otherHospital, setOtherHospital] = useState(false);

  useEffect(() => {
    directoryApi.localities().then(setAreas).catch(() => {});
    facilityApi.search({ type: 'HOSPITAL', size: 100 }).then((p) => setHospitals(p?.content || [])).catch(() => {});
  }, []);

  const set = (k) => (v) => onChange({ ...value, [k]: v });

  return (
    <View>
      <Text style={styles.label}>Mohalla / ward *</Text>
      <Select value={otherArea ? OTHER : value.mohalla} placeholder="Choose the area" onPress={() => setPicker('area')} />
      {otherArea ? (
        <TextInput style={[styles.input, styles.gap]} value={value.mohalla} onChangeText={set('mohalla')} placeholder="Type the mohalla / ward" placeholderTextColor={colors.lightMuted} />
      ) : null}

      <Text style={styles.label}>Hospital</Text>
      <Select value={otherHospital ? OTHER : value.hospital} placeholder="Choose hospital (if admitted)" onPress={() => setPicker('hospital')} />
      {otherHospital ? (
        <TextInput style={[styles.input, styles.gap]} value={value.hospital} onChangeText={set('hospital')} placeholder="Type the hospital name" placeholderTextColor={colors.lightMuted} />
      ) : null}

      <Text style={styles.label}>House / street</Text>
      <TextInput style={styles.input} value={value.addressLine} onChangeText={set('addressLine')} placeholder="e.g. Ward 12, House 45, Gali no. 3" placeholderTextColor={colors.lightMuted} />

      <Text style={styles.label}>Landmark</Text>
      <TextInput style={styles.input} value={value.landmark} onChangeText={set('landmark')} placeholder="e.g. Near Hanuman Mandir" placeholderTextColor={colors.lightMuted} />

      <View style={styles.note}>
        <Ionicons name="lock-closed-outline" size={13} color={colors.muted} />
        <Text style={styles.noteText}>Donors see the mohalla and hospital. House and landmark are shared only with the donor who accepts.</Text>
      </View>

      <PickerModal
        visible={picker === 'area'}
        title="Mohalla / ward"
        items={[...areas.map((a) => ({ key: String(a.id), label: a.name })), { key: 'other', label: OTHER }]}
        onPick={(it) => {
          setPicker(null);
          if (it.key === 'other') {
            setOtherArea(true);
            onChange({ ...value, mohalla: '' });
          } else {
            setOtherArea(false);
            onChange({ ...value, mohalla: it.label });
          }
        }}
        onClose={() => setPicker(null)}
      />
      <PickerModal
        visible={picker === 'hospital'}
        title="Hospital"
        items={[
          { key: 'none', label: 'Not in hospital (at home)' },
          ...hospitals.map((h) => ({ key: String(h.id), label: h.name, sub: h.address || h.area || undefined })),
          { key: 'other', label: OTHER },
        ]}
        onPick={(it) => {
          setPicker(null);
          setOtherHospital(it.key === 'other');
          onChange({ ...value, hospital: it.key === 'other' || it.key === 'none' ? '' : it.label });
        }}
        onClose={() => setPicker(null)}
      />
    </View>
  );
};

const Select = ({ value, placeholder, onPress }) => (
  <TouchableOpacity style={[styles.input, styles.select]} onPress={onPress} activeOpacity={0.8}>
    <Text style={[styles.selectText, !value && { color: colors.lightMuted }]} numberOfLines={1}>{value || placeholder}</Text>
    <Ionicons name="chevron-down" size={18} color={colors.muted} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  label: { fontFamily: fontFamilies.bold, fontSize: 13, color: colors.ink, marginTop: spacing.md, marginBottom: 6 },
  input: {
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.brand.border, borderRadius: radii.input, paddingHorizontal: 12, paddingVertical: 11,
    fontFamily: fontFamilies.medium, fontSize: 14, color: colors.ink,
  },
  gap: { marginTop: 8 },
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectText: { fontFamily: fontFamilies.medium, fontSize: 14, color: colors.ink, flex: 1 },
  note: { flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.md },
  noteText: { flex: 1, fontFamily: fontFamilies.medium, fontSize: 11, color: colors.muted, marginLeft: 6, lineHeight: 16 },
});

export default PatientAddressFields;
