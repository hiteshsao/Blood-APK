import React, { useState } from 'react';
import { StyleSheet, View, Text, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform, Switch, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import userApi from '../../api/userApi';
import ScreenHeader from '../../components/ScreenHeader';
import InputField from '../../components/InputField';
import CustomButton from '../../components/CustomButton';
import BloodGroupPicker from '../../components/BloodGroupPicker';
import { Avatar, changeProfilePhoto, isPhotoRequired } from '../../components/ProfilePhoto';
import { errorText } from '../../modules/directory/directoryApi';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';

const GENDERS = ['MALE', 'FEMALE', 'OTHER'];

/** Lets any signed-in user switch on their donor profile: photo, blood group, age, platelets. */
export const DonorOnboardingScreen = ({ navigation }) => {
  const { user, refreshUser } = useAuth();
  const [bloodGroup, setBloodGroup] = useState(
    user?.bloodGroup ? String(user.bloodGroup).replace('_POSITIVE', '+').replace('_NEGATIVE', '-') : 'O+'
  );
  const [age, setAge] = useState(user?.age ? String(user.age) : '');
  const [gender, setGender] = useState(user?.gender || 'MALE');
  const [platelets, setPlatelets] = useState(!!user?.canDonatePlatelets);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const pickPhoto = async () => {
    setUploading(true);
    setError('');
    try {
      await changeProfilePhoto(refreshUser);
    } catch (e) {
      setError(errorText(e, 'Could not upload the photo. Try again.'));
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    const n = parseInt(age, 10);
    if (!user?.photoUrl) {
      setError('Add your profile photo first. Families need to see who is coming to help.');
      return;
    }
    if (!n || n < 18 || n > 65) {
      setError('Donor must be between 18 and 65 years old');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await userApi.enableDonorProfile({ bloodGroup, age: n, gender, available: true, canDonatePlatelets: platelets });
      await refreshUser();
      navigation.goBack();
      Alert.alert('You are a donor now', platelets ? 'Nearby patients needing blood or platelets can now reach you.' : 'Nearby patients can now reach you.');
    } catch (err) {
      setError(isPhotoRequired(err) ? err.response.data.message : err?.response?.data?.message || 'Could not enable donor profile. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Become a Donor" subtitle="Save lives near you" showBack onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Your photo *</Text>
          <TouchableOpacity style={styles.photoRow} onPress={pickPhoto} disabled={uploading} activeOpacity={0.85}>
            <Avatar uri={user?.photoUrl} name={user?.name} size={64} />
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={styles.photoTitle}>{user?.photoUrl ? 'Photo added' : 'Add a clear face photo'}</Text>
              <Text style={styles.photoSub}>Shown to the family only after you accept a request.</Text>
            </View>
            {uploading ? (
              <ActivityIndicator color={colors.brand.main} />
            ) : (
              <Text style={styles.photoBtn}>{user?.photoUrl ? 'Change' : 'Add'}</Text>
            )}
          </TouchableOpacity>

          <Text style={styles.label}>Blood group</Text>
          <BloodGroupPicker value={bloodGroup} onChange={setBloodGroup} />

          <InputField label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" placeholder="18 - 65" />

          <Text style={styles.label}>Gender</Text>
          <View style={styles.row}>
            {GENDERS.map((g) => (
              <TouchableOpacity key={g} onPress={() => setGender(g)} style={[styles.chip, gender === g && styles.chipOn]}>
                <Text style={[styles.chipText, gender === g && styles.chipTextOn]}>{g.charAt(0) + g.slice(1).toLowerCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.plateletRow}>
            <Ionicons name="flask" size={20} color="#7C3AED" />
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text style={styles.photoTitle}>I can also give platelets</Text>
              <Text style={styles.photoSub}>Platelets are needed for dengue, cancer care and surgery. Takes about 1-2 hours at the blood bank; you can give again after 7 days.</Text>
            </View>
            <Switch value={platelets} onValueChange={setPlatelets} trackColor={{ true: '#C4B5FD' }} thumbColor={platelets ? '#7C3AED' : '#F1F5F9'} />
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <CustomButton tone="blood" title="Enable Donor Profile" onPress={submit} loading={saving} style={{ marginTop: spacing.lg }} />
          <Text style={styles.note}>You can switch donor availability on or off anytime from Home. The doctor at the blood bank always makes the final check.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  content: { padding: spacing.screenPadding, paddingBottom: spacing.xxxl },
  label: { fontFamily: fontFamilies.bold, fontSize: 13, color: colors.navyDark, marginBottom: 8, marginTop: spacing.md },
  row: { flexDirection: 'row' },
  chip: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', marginRight: 8, backgroundColor: '#FFF' },
  chipOn: { backgroundColor: colors.primaryRed, borderColor: colors.primaryRed },
  chipText: { fontFamily: fontFamilies.bold, fontSize: 13, color: colors.muted },
  chipTextOn: { color: '#FFF' },
  photoRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: radii.card, padding: spacing.md,
    borderWidth: 1, borderColor: colors.brand.border,
  },
  photoTitle: { fontFamily: fontFamilies.bold, fontSize: 14, color: colors.navyDark },
  photoSub: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, marginTop: 2, lineHeight: 17 },
  photoBtn: { fontFamily: fontFamilies.bold, fontSize: 13, color: colors.brand.main },
  plateletRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#F5F3FF', borderRadius: radii.card, padding: spacing.md, marginTop: spacing.lg,
  },
  error: { fontFamily: fontFamilies.medium, color: colors.danger, marginTop: spacing.md },
  note: { fontFamily: fontFamilies.regular, fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: spacing.md },
});

export default DonorOnboardingScreen;
