import { isDonorUser, isAdminUser } from '../../utils/userRoles';
import { useFeatures } from '../../context/AppConfigContext';
import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { Avatar, changeProfilePhoto } from '../../components/ProfilePhoto';
import { errorText } from '../../modules/directory/directoryApi';
import userApi from '../../api/userApi';
import requestApi from '../../api/requestApi';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';
import Card from '../../components/Card';
import ScreenHeader from '../../components/ScreenHeader';
import NotificationBell from '../../components/NotificationBell';
import CustomButton from '../../components/CustomButton';
import InputField from '../../components/InputField';
import BloodGroupPicker from '../../components/BloodGroupPicker';
import AccountSecurityCard from '../../components/AccountSecurityCard';
import { LAUNCH_AREA } from '../../config/launchArea';

export const ProfileScreen = ({ navigation }) => {
  const { user, role, logout, refreshUser } = useAuth();
  // Admin is a management account: no donor tools, no business listing, no self-delete
  const isAdmin = isAdminUser(user);
  const isDonor = isDonorUser(user) && !isAdmin;
  const features = useFeatures();

  const [available, setAvailable] = useState(user?.available ?? true);
  const [updatingAvailability, setUpdatingAvailability] = useState(false);
  const [updatingLocation, setUpdatingLocation] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Edit Profile Modal State
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState(user?.name || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [editCity, setEditCity] = useState(user?.city || '');
  const [editBloodGroup, setEditBloodGroup] = useState(user?.bloodGroup || 'A+');
  const [editAge, setEditAge] = useState(String(user?.age || '25'));
  const [editGender, setEditGender] = useState(user?.gender || 'Male');
  const [savingProfile, setSavingProfile] = useState(false);
  const [editError, setEditError] = useState(null);

  useEffect(() => {
    if (user) {
      setAvailable(user.available ?? true);
      setEditName(user.name || '');
      setEditPhone(user.phone || '');
      setEditCity(user.city || '');
      setEditBloodGroup(user.bloodGroup || 'A+');
      setEditAge(String(user.age || '25'));
      setEditGender(user.gender || 'Male');
    }
  }, [user]);

  const toggleAvailability = async (newValue) => {
    setAvailable(newValue);
    try {
      setUpdatingAvailability(true);
      await requestApi.updateAvailability(newValue);
      await refreshUser();
    } catch (err) {
      setAvailable(!newValue);
      const msg = err?.response?.data?.message || 'Failed to update availability.';
      Alert.alert('Availability', msg);
    } finally {
      setUpdatingAvailability(false);
    }
  };

  const handleUpdateLocation = async () => {
    try {
      setUpdatingLocation(true);
      setLocationFeedback('');

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Location Permission',
          'GPS permission was denied. Please allow location access in your device settings.'
        );
        return;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const lat = loc.coords.latitude;
      const lng = loc.coords.longitude;

      // Update server location
      await userApi.updateLocation({ latitude: lat, longitude: lng });

      // Reverse geocode to detect city
      try {
        const reverse = await Location.reverseGeocodeAsync({
          latitude: lat,
          longitude: lng,
        });

        if (reverse && reverse.length > 0) {
          const detectedCity =
            reverse[0].city || reverse[0].subregion || reverse[0].district || reverse[0].region;
          if (detectedCity) {
            await userApi.updateProfile({ city: detectedCity });
          }
          setLocationFeedback(
            `Location updated: ${detectedCity || 'Coordinates'} (${lat.toFixed(4)}, ${lng.toFixed(4)})`
          );
        } else {
          setLocationFeedback(`Location updated: (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        }
      } catch {
        setLocationFeedback(`Location updated: (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
      }

      await refreshUser();
      Alert.alert('Location Updated 📍', 'Your live coordinates have been synchronized.');
    } catch (err) {
      console.warn('[Location Error]', err?.message);
      Alert.alert('GPS Error', 'Failed to retrieve current coordinates. Check device GPS settings.');
    } finally {
      setUpdatingLocation(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      setEditError('Name is required.');
      return;
    }
    if (!editPhone.trim() || !/^[0-9]{10}$/.test(editPhone.trim())) {
      setEditError('Please enter a valid 10-digit mobile number.');
      return;
    }

    try {
      setSavingProfile(true);
      setEditError(null);

      const payload = {
        name: editName.trim(),
        phone: editPhone.trim(),
        city: editCity.trim() || LAUNCH_AREA.city,
        bloodGroup: editBloodGroup,
        ...(isDonor
          ? {
              age: parseInt(editAge, 10) || 25,
              gender: editGender,
            }
          : {}),
      };

      await userApi.updateProfile(payload);
      await refreshUser();
      setEditModalVisible(false);
      Alert.alert('Success', 'Profile updated successfully.');
    } catch (err) {
      console.log('[Update Profile Error]', err?.response?.data || err?.message);
      setEditError(err?.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of MyCityZone?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? All your personal information (name, phone number, location, push tokens) will be permanently anonymized. This action is permanent and cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Forever',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeletingAccount(true);
              await userApi.deleteAccount();
              Alert.alert('Account Deleted', 'Your account has been deleted and personal data anonymized.');
              await logout();
            } catch (err) {
              Alert.alert(
                'Delete Failed',
                err?.response?.data?.message || 'Failed to delete account. Please try again.'
              );
            } finally {
              setDeletingAccount(false);
            }
          },
        },
      ]
    );
  };

  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [plateletBusy, setPlateletBusy] = useState(false);

  const handleChangePhoto = async () => {
    setPhotoBusy(true);
    setPhotoError('');
    try {
      await changeProfilePhoto(refreshUser);
    } catch (e) {
      setPhotoError(errorText(e, 'Could not upload the photo. Try again.'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const togglePlatelets = async (value) => {
    setPlateletBusy(true);
    try {
      await userApi.updateProfile({ canDonatePlatelets: value });
      await refreshUser();
    } catch (e) {
      Alert.alert('Error', errorText(e, 'Could not save. Try again.'));
    } finally {
      setPlateletBusy(false);
    }
  };

  const initials = (user?.name || 'LD')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScreenHeader
        title="My Profile"
        subtitle="Account, location and privacy settings"
        rightComponent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <NotificationBell style={{ marginRight: 8 }} />
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                setEditError(null);
                setEditModalVisible(true);
              }}
              style={styles.editHeaderBtn}
            >
              <Feather name="edit-3" size={16} color={colors.brand.main} />
              <Text style={styles.editHeaderBtnText}>Edit</Text>
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* User Card */}
        <Card style={styles.profileCard}>
          <View style={styles.avatarRow}>
            <TouchableOpacity onPress={handleChangePhoto} disabled={photoBusy} activeOpacity={0.85}>
              <Avatar uri={user?.photoUrl} name={user?.name} size={64} />
              <View style={styles.camBadge}>
                {photoBusy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="camera" size={13} color="#FFFFFF" />}
              </View>
            </TouchableOpacity>

            <View style={styles.nameBlock}>
              <Text style={styles.profileName}>{user?.name || 'MyCityZone user'}</Text>
              <Text style={styles.profileEmail}>{user?.email || ''}</Text>
              <View style={[styles.roleBadge, !isDonor && styles.memberBadge]}>
                <Text style={[styles.roleBadgeText, !isDonor && styles.memberBadgeText]}>{isAdmin ? 'ADMIN' : isDonor ? 'DONOR' : 'MEMBER'}</Text>
              </View>
            </View>
          </View>
          {!user?.photoUrl ? (
            <TouchableOpacity style={styles.photoHint} onPress={handleChangePhoto} activeOpacity={0.85}>
              <Ionicons name="alert-circle" size={16} color="#B45309" />
              <Text style={styles.photoHintText}>Add your photo (optional). It helps donors and families trust you.</Text>
            </TouchableOpacity>
          ) : null}
          {photoError ? <Text style={styles.photoErr}>{photoError}</Text> : null}
        </Card>

        {features.directory && !isAdmin && (
          <Card style={styles.settingCard}>
            <TouchableOpacity style={styles.settingRow} activeOpacity={0.8} onPress={() => navigation.navigate('Business')}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>My business</Text>
                <Text style={styles.settingDesc}>List your shop in the Raigarh City Directory, or see your enquiries, offers and timing.</Text>
              </View>
              <Text style={styles.editLink}>Open</Text>
            </TouchableOpacity>
          </Card>
        )}

        {!isDonor && !isAdmin && (
          <Card style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Become a blood donor</Text>
                <Text style={styles.settingDesc}>Enable your donor profile to get requests from patients near you.</Text>
              </View>
              <TouchableOpacity activeOpacity={0.8} onPress={() => navigation.navigate('DonorOnboarding')}>
                <Text style={styles.editLink}>Enable</Text>
              </TouchableOpacity>
            </View>
          </Card>
        )}

        {/* Donor Availability Settings */}
        {isDonor && (
          <Card style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Donation Availability</Text>
                <Text style={styles.settingDesc}>
                  {available
                    ? 'Active in search. You will receive notifications for nearby blood requests'
                    : 'Turned off. You will not receive donation alerts'}
                </Text>
              </View>

              <Switch
                value={available}
                onValueChange={toggleAvailability}
                disabled={updatingAvailability}
                trackColor={{ false: '#E2E8F0', true: colors.borderPink }}
                thumbColor={available ? colors.primaryRed : '#94A3B8'}
              />
            </View>
          </Card>
        )}

        {isDonor && (
          <Card style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>I can give platelets</Text>
                <Text style={styles.settingDesc}>
                  {user?.canDonatePlatelets ? 'You will also get platelet requests (dengue, cancer care, surgery).' : 'Turn on to also get platelet requests.'}
                </Text>
              </View>
              <Switch
                value={!!user?.canDonatePlatelets}
                onValueChange={togglePlatelets}
                disabled={plateletBusy}
                trackColor={{ false: '#E2E8F0', true: '#C4B5FD' }}
                thumbColor={user?.canDonatePlatelets ? '#7C3AED' : '#94A3B8'}
              />
            </View>
          </Card>
        )}

        {/* Profile Details Card */}
        <Card style={styles.detailsCard}>
          <View style={styles.detailsCardHeader}>
            <Text style={styles.cardHeaderTitle}>Account Details</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setEditModalVisible(true)}
            >
              <Text style={styles.editLink}>Edit Profile</Text>
            </TouchableOpacity>
          </View>

          {isDonor && (
            <View style={styles.infoRow}>
              <View style={styles.infoIconBox}>
                <Ionicons name="water" size={18} color={colors.primaryRed} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>Blood Group</Text>
                <Text style={styles.infoValue}>{user?.bloodGroup || 'Not Specified'}</Text>
              </View>
            </View>
          )}

          <View style={styles.infoRow}>
            <View style={styles.infoIconBox}>
              <Ionicons name="call" size={18} color={colors.brand.main} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>Phone Number</Text>
              <Text style={styles.infoValue}>{user?.phone || 'Not Specified'}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoIconBox}>
              <Ionicons name="location" size={18} color={colors.brand.main} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>City / Area</Text>
              <Text style={styles.infoValue}>{user?.city || LAUNCH_AREA.city}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoIconBox}>
              <Ionicons name="shield-checkmark" size={18} color={colors.success} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>Privacy Shield</Text>
              <Text style={styles.infoValue}>Contact hidden until a request is accepted</Text>
            </View>
          </View>
        </Card>

        {/* Update GPS Location Button */}
        <Card style={styles.locationCard}>
          <Text style={styles.cardHeaderTitle}>Live GPS Location</Text>
          <Text style={styles.locationDesc}>
            Keep your location updated so recipients can find you within 10 km.
          </Text>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleUpdateLocation}
            disabled={updatingLocation}
            style={styles.updateLocationBtn}
          >
            {updatingLocation ? (
              <ActivityIndicator size="small" color={colors.brand.main} />
            ) : (
              <>
                <Ionicons name="navigate-circle-outline" size={20} color={colors.brand.main} />
                <Text style={styles.updateLocationBtnText}>Update My Current Location</Text>
              </>
            )}
          </TouchableOpacity>

          {locationFeedback ? (
            <Text style={styles.locationFeedbackText}>📍 {locationFeedback}</Text>
          ) : null}
        </Card>

        <AccountSecurityCard />

        {/* About MyCityZone */}
        <Card style={styles.aboutCard}>
          <Text style={styles.aboutTitle}>Your privacy comes first</Text>
          <Text style={styles.aboutDesc}>
            Your phone number and address are shared only after a donor accepts your request.
            Blood donation stays free and direct, with no middlemen.
          </Text>
        </Card>

        {/* Sign Out Button */}
        <CustomButton
          title="Sign Out"
          onPress={handleLogout}
          variant="outline"
          style={styles.logoutBtn}
          textStyle={{ color: colors.danger }}
        />

        {/* Delete My Account Option (Play Store Compliance) */}
        {!isAdmin && (
        <View style={styles.dangerZoneCard}>
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.deleteAccountBtn}
            onPress={handleDeleteAccount}
            disabled={deletingAccount}
          >
            {deletingAccount ? (
              <ActivityIndicator size="small" color={colors.danger} />
            ) : (
              <View style={styles.deleteAccountRow}>
                <Ionicons name="trash-outline" size={16} color={colors.danger} />
                <Text style={styles.deleteAccountBtnText}>Delete My Account</Text>
              </View>
            )}
          </TouchableOpacity>
          <Text style={styles.deleteAccountDesc}>
            Permanently anonymizes your personal information (name, phone, location, push tokens) and deactivates your account.
          </Text>
        </View>
        )}
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setEditModalVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={24} color={colors.navyDark} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {editError && (
                <View style={styles.modalErrorBanner}>
                  <Ionicons name="alert-circle" size={16} color={colors.danger} />
                  <Text style={styles.modalErrorText}>{editError}</Text>
                </View>
              )}

              <InputField
                label="Full Name"
                placeholder="e.g. Aarav Sharma"
                value={editName}
                onChangeText={setEditName}
              />

              <InputField
                label="Phone Number (10 digits)"
                placeholder="10-digit mobile number"
                value={editPhone}
                onChangeText={setEditPhone}
                keyboardType="phone-pad"
                maxLength={10}
              />

              <InputField
                label="City / Locality"
                placeholder="e.g. Kotra Road, Raigarh"
                value={editCity}
                onChangeText={setEditCity}
              />

              {isDonor && (
                <>
                  <BloodGroupPicker
                    label="Blood Group"
                    value={editBloodGroup}
                    onChange={setEditBloodGroup}
                  />

                  <InputField
                    label="Age (18-65)"
                    placeholder="e.g. 26"
                    value={editAge}
                    onChangeText={setEditAge}
                    keyboardType="numeric"
                    maxLength={2}
                  />
                </>
              )}

              <CustomButton
                title="Save Changes"
                onPress={handleSaveProfile}
                loading={savingProfile}
                variant="primary"
                style={{ marginTop: spacing.md, marginBottom: spacing.sm }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.pageBg,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: spacing.xxxl,
  },
  editHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brand.soft,
    borderColor: colors.brand.border,
    borderWidth: 1,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: radii.button,
    gap: 4,
  },
  editHeaderBtnText: {
    fontFamily: fontFamilies.bold,
    fontSize: 12,
    color: colors.brand.main,
  },
  profileCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  camBadge: {
    position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.brand.main,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF',
  },
  photoHint: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF3C7', borderRadius: radii.sm, padding: spacing.sm, marginTop: spacing.md,
  },
  photoHintText: { flex: 1, fontFamily: fontFamilies.semiBold, fontSize: 12, color: '#92400E', marginLeft: 6 },
  photoErr: { fontFamily: fontFamilies.semiBold, fontSize: 12, color: colors.danger, marginTop: spacing.sm },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.brand.main,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.brandGlow,
  },
  avatarText: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 22,
    color: '#FFFFFF',
  },
  nameBlock: {
    flex: 1,
    marginLeft: spacing.lg,
  },
  profileName: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 20,
    color: colors.navyDark,
    letterSpacing: -0.4,
  },
  profileEmail: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.secondaryBtnBg,
    borderColor: colors.borderPink,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 3,
    marginTop: spacing.xs + 2,
  },
  roleBadgeText: {
    fontFamily: fontFamilies.bold,
    fontSize: 11,
    color: colors.primaryRed,
    letterSpacing: 0.5,
  },
  memberBadge: {
    backgroundColor: colors.brand.soft,
    borderColor: colors.brand.border,
  },
  memberBadgeText: {
    color: colors.brand.main,
  },
  settingCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 15,
    color: colors.navyDark,
  },
  settingDesc: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 16,
    paddingRight: spacing.sm,
  },
  detailsCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  detailsCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  cardHeaderTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 16,
    color: colors.navyDark,
    letterSpacing: -0.3,
  },
  editLink: {
    fontFamily: fontFamilies.bold,
    fontSize: 13,
    color: colors.brand.main,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  infoIconBox: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.pageBg,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  infoLabel: {
    fontFamily: fontFamilies.medium,
    fontSize: 11,
    color: colors.muted,
  },
  infoValue: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    color: colors.navyDark,
    marginTop: 1,
  },
  locationCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  locationDesc: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
    marginBottom: spacing.sm,
  },
  updateLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.soft,
    borderColor: colors.brand.border,
    borderWidth: 1,
    borderRadius: radii.button,
    paddingVertical: 12,
    gap: 6,
  },
  updateLocationBtnText: {
    fontFamily: fontFamilies.bold,
    fontSize: 13,
    color: colors.brand.main,
  },
  locationFeedbackText: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: colors.brand.dark,
    textAlign: 'center',
    marginTop: spacing.xs + 2,
  },
  aboutCard: {
    padding: spacing.lg,
    backgroundColor: '#FFFFFF',
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  aboutTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    color: colors.navyDark,
  },
  aboutDesc: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
    lineHeight: 17,
  },
  logoutBtn: {
    borderColor: '#FECACA',
    backgroundColor: '#FFFFFF',
    marginBottom: spacing.md,
  },
  dangerZoneCard: {
    alignItems: 'center',
    marginBottom: spacing.xl,
    paddingHorizontal: spacing.md,
  },
  deleteAccountBtn: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
  },
  deleteAccountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deleteAccountBtnText: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    color: colors.danger,
    textDecorationLine: 'underline',
  },
  deleteAccountDesc: {
    fontFamily: fontFamilies.regular,
    fontSize: 11,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 15,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    padding: spacing.xl,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 20,
    color: colors.navyDark,
  },
  modalErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.urgent.bg,
    borderColor: colors.status.urgent.border,
    borderWidth: 1,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    gap: 6,
  },
  modalErrorText: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: colors.danger,
    flex: 1,
  },
});

export default ProfileScreen;
