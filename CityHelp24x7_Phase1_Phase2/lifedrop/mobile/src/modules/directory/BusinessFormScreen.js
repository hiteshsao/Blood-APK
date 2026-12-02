import React, { useEffect, useMemo, useState } from 'react';
import {
  StyleSheet, View, Text, TextInput, TouchableOpacity, ScrollView, Image, Modal, FlatList, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import ScreenHeader from '../../components/ScreenHeader';
import { directoryApi, businessApi, pickAndUploadPhoto, mediaUrl, errorText } from './directoryApi';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';

const brand = colors.brand;
const MAX_PHOTOS = 5;
const OTHER = 'Other (type below)';

/** Media id from a "/api/media/<id>" url. */
const idOf = (url) => (url || '').split('/').pop();

/** Listing / submission -> form values (same shape as the web form). */
export const toFormValues = (src) => {
  if (!src) return null;
  const d = src.details || src;
  return {
    categoryId: d.categoryId || null,
    categoryName: src.categoryName || '',
    name: d.name || '',
    mohalla: d.mohalla || '',
    address: d.address || '',
    phones: d.phones || d.phone || '',
    whatsapp: d.whatsapp || '',
    hours: d.hours || '',
    description: d.description || '',
    logoId: d.logoId || idOf(src.logoUrl) || '',
    photoIds: (d.photoIds || (src.photoUrls || []).map(idOf)).filter(Boolean),
    latitude: d.latitude ?? null,
    longitude: d.longitude ?? null,
  };
};

const EMPTY = {
  categoryId: null, categoryName: '', name: '', mohalla: '', address: '', phones: '', whatsapp: '', hours: '', description: '',
  logoId: '', photoIds: [], latitude: null, longitude: null,
};

/**
 * New business, edit of a live business, fixing a rejected request, or claiming an imported listing
 * (route.params: initial, claimId, claimName). Everything goes to the admin for approval.
 */
export const BusinessFormScreen = ({ navigation, route }) => {
  const claimId = route?.params?.claimId || null;
  const [form, setForm] = useState(route?.params?.initial || EMPTY);
  const [cats, setCats] = useState([]);
  const [areas, setAreas] = useState([]);
  const [otherArea, setOtherArea] = useState(false);
  const [picker, setPicker] = useState(null); // 'cat' | 'area'
  const [uploading, setUploading] = useState(null); // 'logo' | 'photo'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    directoryApi.categories(true).then(setCats).catch(() => {});
    directoryApi.localities().then(setAreas).catch(() => {});
    if (claimId && !route?.params?.initial) {
      directoryApi.listing(claimId).then((l) => setForm({ ...toFormValues(l), logoId: '', photoIds: [] })).catch(() => {});
    }
  }, [claimId, route?.params?.initial]);

  useEffect(() => {
    if (form.mohalla && areas.length && !areas.some((a) => a.name === form.mohalla)) setOtherArea(true);
  }, [areas, form.mohalla]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const catName = form.categoryName || cats.find((c) => c.id === form.categoryId)?.name || '';

  const upload = async (kind) => {
    setError('');
    setUploading(kind);
    try {
      const res = await pickAndUploadPhoto({ square: kind === 'logo' });
      if (!res) return;
      if (kind === 'logo') set('logoId')(res.id);
      else setForm((f) => ({ ...f, photoIds: [...f.photoIds, res.id].slice(0, MAX_PHOTOS) }));
    } catch (e) {
      setError(errorText(e, 'Photo upload failed'));
    } finally {
      setUploading(null);
    }
  };

  const locate = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Allow location to pin your shop on the map.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setForm((f) => ({ ...f, latitude: pos.coords.latitude, longitude: pos.coords.longitude }));
    } catch {
      setError('Could not read your location. Try again outdoors.');
    }
  };

  const submit = async () => {
    setError('');
    const missing = !form.categoryId ? 'Choose a category' : !form.name.trim() ? 'Write your business name'
      : !form.mohalla.trim() ? 'Choose your mohalla / area' : !form.address.trim() ? 'Write the address'
        : !form.phones.trim() ? 'Add a phone number' : !form.logoId ? 'Upload your logo or shop photo'
          : !form.photoIds.length ? 'Add at least one photo' : null;
    if (missing) {
      setError(missing);
      return;
    }
    const body = {
      categoryId: form.categoryId, name: form.name.trim(), mohalla: form.mohalla.trim(), address: form.address.trim(),
      phones: form.phones.trim(), whatsapp: form.whatsapp.trim() || null, hours: form.hours.trim() || null,
      description: form.description.trim() || null, logoId: form.logoId, photoIds: form.photoIds,
      latitude: form.latitude, longitude: form.longitude,
    };
    setBusy(true);
    try {
      if (claimId) await businessApi.claim(claimId, body);
      else await businessApi.submit(body);
      Alert.alert('Sent for approval', 'The MyCityZone team will check your details. You will get a notification once it is approved.');
      navigation.navigate('Business');
    } catch (e) {
      setError(errorText(e, 'Could not send'));
    } finally {
      setBusy(false);
    }
  };

  const catOptions = useMemo(
    () => [...cats].sort((a, b) => (a.section + a.name).localeCompare(b.section + b.name)),
    [cats]
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title={claimId ? 'Claim this business' : 'Your business details'}
        subtitle={claimId ? route?.params?.claimName || 'Raigarh City Directory' : 'Checked by admin before it goes live'}
        showBack
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Label text="Business name *" />
          <TextInput value={form.name} onChangeText={set('name')} placeholder="e.g. Sharma Electricals" style={styles.input} placeholderTextColor={colors.lightMuted} />

          <Label text="Category *" />
          <Select value={catName} placeholder="Choose a category" onPress={() => setPicker('cat')} />

          <Label text="Mohalla / area *" />
          <Select value={otherArea ? OTHER : form.mohalla} placeholder="Choose your area" onPress={() => setPicker('area')} />
          {otherArea ? (
            <TextInput value={form.mohalla} onChangeText={set('mohalla')} placeholder="Type your area name" style={[styles.input, { marginTop: 8 }]} placeholderTextColor={colors.lightMuted} />
          ) : null}

          <Label text="Full address *" />
          <TextInput value={form.address} onChangeText={set('address')} placeholder="Shop no., street, landmark" style={styles.input} placeholderTextColor={colors.lightMuted} />

          <Label text="Phone number(s) *" />
          <TextInput value={form.phones} onChangeText={set('phones')} placeholder="10-digit, separate two numbers with a comma" keyboardType="phone-pad" style={styles.input} placeholderTextColor={colors.lightMuted} />

          <Label text="WhatsApp number" />
          <TextInput value={form.whatsapp} onChangeText={set('whatsapp')} placeholder="10-digit (optional)" keyboardType="phone-pad" style={styles.input} placeholderTextColor={colors.lightMuted} />

          <Label text="Timing" />
          <TextInput value={form.hours} onChangeText={set('hours')} placeholder="e.g. 9 AM - 8 PM, Sunday closed" style={styles.input} placeholderTextColor={colors.lightMuted} />

          <Label text="About your business" />
          <TextInput
            value={form.description}
            onChangeText={set('description')}
            placeholder="What you offer, brands, home visit, etc."
            multiline
            style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]}
            placeholderTextColor={colors.lightMuted}
          />

          <Label text="Logo or shop photo *" />
          <View style={styles.photoRow}>
            {form.logoId ? (
              <Thumb uri={mediaUrl(`/api/media/${form.logoId}`)} onRemove={() => set('logoId')('')} square />
            ) : (
              <AddTile loading={uploading === 'logo'} onPress={() => upload('logo')} />
            )}
          </View>

          <Label text={`Photos * (${form.photoIds.length}/${MAX_PHOTOS})`} />
          <View style={styles.photoRow}>
            {form.photoIds.map((id) => (
              <Thumb key={id} uri={mediaUrl(`/api/media/${id}`)} onRemove={() => setForm((f) => ({ ...f, photoIds: f.photoIds.filter((x) => x !== id) }))} />
            ))}
            {form.photoIds.length < MAX_PHOTOS ? <AddTile loading={uploading === 'photo'} onPress={() => upload('photo')} /> : null}
          </View>

          <TouchableOpacity style={styles.locate} onPress={locate} activeOpacity={0.85}>
            <Ionicons name={form.latitude != null ? 'checkmark-circle' : 'locate'} size={18} color={form.latitude != null ? colors.success : brand.main} />
            <Text style={styles.locateText}>
              {form.latitude != null ? 'Map location added (tap to update)' : 'Add map location (stand at your shop)'}
            </Text>
          </TouchableOpacity>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TouchableOpacity style={[styles.submit, (busy || uploading) && { opacity: 0.6 }]} disabled={!!busy || !!uploading} onPress={submit} activeOpacity={0.9}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="send" size={18} color="#FFFFFF" />}
            <Text style={styles.submitText}>Send for approval</Text>
          </TouchableOpacity>
          <Text style={styles.small}>Your business goes live after the MyCityZone team approves it. Changes are checked again.</Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <PickerModal
        visible={picker === 'cat'}
        title="Choose a category"
        items={catOptions.map((c) => ({ key: String(c.id), label: c.name, sub: c.section }))}
        onClose={() => setPicker(null)}
        onPick={(it) => {
          setForm((f) => ({ ...f, categoryId: Number(it.key), categoryName: it.label }));
          setPicker(null);
        }}
      />
      <PickerModal
        visible={picker === 'area'}
        title="Choose your mohalla / area"
        items={[...areas.map((a) => ({ key: String(a.id), label: a.name })), { key: 'other', label: OTHER }]}
        onClose={() => setPicker(null)}
        onPick={(it) => {
          if (it.key === 'other') {
            setOtherArea(true);
            set('mohalla')('');
          } else {
            setOtherArea(false);
            set('mohalla')(it.label);
          }
          setPicker(null);
        }}
      />
    </SafeAreaView>
  );
};

const Label = ({ text }) => <Text style={styles.label}>{text}</Text>;

const Select = ({ value, placeholder, onPress }) => (
  <TouchableOpacity style={[styles.input, styles.select]} onPress={onPress} activeOpacity={0.8}>
    <Text style={[styles.selectText, !value && { color: colors.lightMuted }]}>{value || placeholder}</Text>
    <Ionicons name="chevron-down" size={18} color={colors.muted} />
  </TouchableOpacity>
);

const Thumb = ({ uri, onRemove, square }) => (
  <View style={[styles.thumb, square && { borderRadius: 16 }]}>
    <Image source={{ uri }} style={styles.thumbImg} />
    <TouchableOpacity style={styles.remove} onPress={onRemove} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
      <Ionicons name="close" size={14} color="#FFFFFF" />
    </TouchableOpacity>
  </View>
);

const AddTile = ({ onPress, loading }) => (
  <TouchableOpacity style={[styles.thumb, styles.add]} onPress={onPress} disabled={loading} activeOpacity={0.8}>
    {loading ? <ActivityIndicator color={brand.main} /> : <Ionicons name="image-outline" size={24} color={brand.main} />}
    <Text style={styles.addText}>{loading ? 'Uploading' : 'Add'}</Text>
  </TouchableOpacity>
);

export const PickerModal = ({ visible, title, items, onPick, onClose }) => {
  const [q, setQ] = useState('');
  const list = items.filter((i) => !q.trim() || `${i.label} ${i.sub || ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.sheetBg}>
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={22} color={colors.ink} />
            </TouchableOpacity>
          </View>
          <TextInput value={q} onChangeText={setQ} placeholder="Search" style={[styles.input, { marginBottom: 8 }]} placeholderTextColor={colors.lightMuted} />
          <FlatList
            data={list}
            keyExtractor={(i) => i.key}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.option} onPress={() => { setQ(''); onPick(item); }}>
                <Text style={styles.optionText}>{item.label}</Text>
                {item.sub ? <Text style={styles.optionSub}>{item.sub}</Text> : null}
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  content: { padding: spacing.lg, paddingBottom: 80 },
  label: { fontFamily: fontFamilies.bold, fontSize: 13, color: colors.ink, marginTop: spacing.md, marginBottom: 6 },
  input: {
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: brand.border, borderRadius: radii.input, paddingHorizontal: 12, paddingVertical: 11,
    fontFamily: fontFamilies.medium, fontSize: 14, color: colors.ink,
  },
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectText: { fontFamily: fontFamilies.medium, fontSize: 14, color: colors.ink, flex: 1 },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap' },
  thumb: { width: 92, height: 92, borderRadius: 14, marginRight: 8, marginBottom: 8, overflow: 'hidden', backgroundColor: brand.soft },
  thumbImg: { width: '100%', height: '100%' },
  remove: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(15,23,42,0.7)', borderRadius: 10, padding: 3 },
  add: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: brand.border },
  addText: { fontFamily: fontFamilies.semiBold, fontSize: 12, color: brand.main, marginTop: 4 },
  locate: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.lg },
  locateText: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: brand.main, marginLeft: 6 },
  error: { fontFamily: fontFamilies.semiBold, fontSize: 13, color: colors.danger, marginTop: spacing.lg },
  submit: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: brand.main, borderRadius: radii.button, paddingVertical: 14, marginTop: spacing.lg,
  },
  submitText: { fontFamily: fontFamilies.bold, fontSize: 15, color: '#FFFFFF', marginLeft: 8 },
  small: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: spacing.md },
  sheetBg: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, maxHeight: '80%' },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  sheetTitle: { fontFamily: fontFamilies.extraBold, fontSize: 16, color: colors.ink },
  option: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  optionText: { fontFamily: fontFamilies.semiBold, fontSize: 14, color: colors.ink },
  optionSub: { fontFamily: fontFamilies.medium, fontSize: 11, color: colors.muted, marginTop: 2 },
});

export default BusinessFormScreen;
