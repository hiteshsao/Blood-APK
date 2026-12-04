import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Circle } from 'react-native-maps';
import { mapsEnabled, MapFallback } from '../../utils/maps';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import requestApi from '../../api/requestApi';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';
import Card from '../../components/Card';
import StatusBadge from '../../components/StatusBadge';
import ScreenHeader from '../../components/ScreenHeader';
import CustomButton from '../../components/CustomButton';
import Loader from '../../components/Loader';
import { formatDistance, formatTimeAgo, formatDate } from '../../utils/formatters';
import { LAUNCH_AREA } from '../../config/launchArea';
import { Avatar, usePhotoGate, isPhotoRequired } from '../../components/ProfilePhoto';
import { RequestTypeBadge, typeLabel } from '../../components/RequestTypeToggle';
import { confirmAsync } from '../../utils/confirm';
import NearbyBloodBanksCard from '../../components/NearbyBloodBanksCard';

export const RequestDetailScreen = ({ route, navigation }) => {
  const { requestId } = route.params || {};

  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [acceptedData, setAcceptedData] = useState(null);
  const [error, setError] = useState(null);
  const photoGate = usePhotoGate();

  const fetchDetails = useCallback(async () => {
    if (!requestId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await requestApi.getRequestDetails(requestId);
      setRequest(data);

      if (data?.recipientPhone) {
        setAcceptedData(data);
      }
    } catch (err) {
      console.log('[Fetch Detail Error]', err?.response?.data || err?.message);
      setError(err?.response?.data?.message || 'Failed to load request details.');
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleAccept = async (retried = false) => {
    const what = typeLabel(request?.requestType).toLowerCase();
    if (!retried) {
      const ok = await confirmAsync(
        `Donate ${what}?`,
        `You are saying you can give ${request?.bloodGroup} ${what} for ${request?.patientName || 'this patient'}. Your name, photo and phone will be shared with the family.`,
        'Yes, I will help'
      );
      if (!ok) return;
    }
    if (!(await photoGate.ask('Add your photo before accepting. The family will see who is coming to help.'))) return;
    try {
      setActing(true);
      const res = await requestApi.acceptRequest(requestId);
      setAcceptedData(res);
      fetchDetails();
      Alert.alert('Thank you!', `Call ${res?.recipientName || 'the family'} now and tell them when you will reach.`);
    } catch (err) {
      if (isPhotoRequired(err) && !retried) {
        setActing(false);
        if (await photoGate.force(err.response.data.message)) handleAccept(true);
        return;
      }
      if (err?.response?.status === 409) {
        Alert.alert('Another donor already accepted', 'Someone accepted this request a moment ago. Thank you for being ready to help!');
        navigation.goBack();
      } else {
        Alert.alert('Error', err?.response?.data?.message || 'Failed to accept request.');
      }
    } finally {
      setActing(false);
    }
  };

  const handleReject = async () => {
    const ok = await confirmAsync('Decline this request?', 'It will leave your list. The family can still get help from other donors.', 'Decline', true);
    if (!ok) return;
    try {
      setActing(true);
      await requestApi.rejectRequest(requestId);
      navigation.goBack();
    } catch (err) {
      Alert.alert('Error', 'Failed to decline request.');
    } finally {
      setActing(false);
    }
  };

  const handleCall = (phone) => {
    if (!phone) return;
    Linking.openURL(`tel:${phone}`);
  };

  const handleWhatsApp = (phone, recipientName) => {
    if (!phone) return;
    const cleanPhone = phone.replace(/\D/g, '');
    const message = encodeURIComponent(
      `Hello ${recipientName || ''}, I accepted your blood donation request for ${request?.bloodGroup || ''} on MyCityZone. I am ready to coordinate.`
    );
    const waUrl = `whatsapp://send?phone=${cleanPhone}&text=${message}`;

    Linking.canOpenURL(waUrl)
      .then((supported) => {
        if (supported) {
          Linking.openURL(waUrl);
        } else {
          Linking.openURL(`https://wa.me/${cleanPhone}?text=${message}`);
        }
      })
      .catch(() => {
        Linking.openURL(`https://wa.me/${cleanPhone}?text=${message}`);
      });
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScreenHeader title="Request Details" showBack onBack={() => navigation.goBack()} />
        <Loader message="Loading blood request details..." fullScreen />
      </SafeAreaView>
    );
  }

  if (error || !request) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScreenHeader title="Request Details" showBack onBack={() => navigation.goBack()} />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.danger} />
          <Text style={styles.errorTitle}>Could not load request</Text>
          <Text style={styles.errorDesc}>{error || 'Request not found.'}</Text>
          <CustomButton tone="blood"
            title="Try Again"
            onPress={fetchDetails}
            variant="secondary"
            style={{ marginTop: spacing.md }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const isAccepted =
    request.status === 'ACCEPTED' ||
    request.status === 'COMPLETED' ||
    !!acceptedData?.recipientPhone ||
    request.myResponseStatus === 'ACCEPTED';

  const recipientPhone = acceptedData?.recipientPhone || request.recipientPhone;
  const recipientName =
    acceptedData?.recipientName || request.recipientName || request.recipientFirstName || 'Recipient';
  const recipientPhoto = acceptedData?.recipientPhotoUrl || request.recipientPhotoUrl;
  const exactLat = acceptedData?.latitude ?? request.latitude;
  const exactLng = acceptedData?.longitude ?? request.longitude;
  const houseLine = [acceptedData?.addressLine || request.addressLine, acceptedData?.landmark || request.landmark]
    .filter(Boolean).join(' • ');
  const place = [request.hospital, request.mohalla].filter(Boolean).join(', ') || request.city || LAUNCH_AREA.city;
  const openDirections = () => {
    const dest = exactLat != null ? `${exactLat},${exactLng}` : `${place}, Raigarh`;
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`);
  };

  // Default coordinate for map preview (launch area fallback)
  const mapLat = request.latitude || LAUNCH_AREA.lat;
  const mapLng = request.longitude || LAUNCH_AREA.lng;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScreenHeader
        title={`${typeLabel(request.requestType)} request`}
        subtitle={`ID: #${requestId} • ${request.city || 'Nearby'}`}
        showBack
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Main Status & Patient Card */}
        <Card style={styles.heroCard} variant="highlight">
          <View style={styles.heroTopRow}>
            <View style={styles.bloodBadgeLarge}>
              <Text style={styles.bloodBadgeTextLarge}>{request.bloodGroup}</Text>
            </View>

            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={styles.patientName}>{request.patientName || 'Emergency Patient'}</Text>
              <RequestTypeBadge type={request.requestType} />
              <Text style={styles.unitsNeeded}>
                {request.unitsNeeded || 1} unit(s) of {typeLabel(request.requestType).toLowerCase()}
              </Text>
              <Text style={styles.timeAgoText}>
                Posted {formatTimeAgo(request.createdAt)}
              </Text>
            </View>

            <StatusBadge status={request.urgency || 'NORMAL'} size="md" />
          </View>
        </Card>

        {/* Accepted Contact Information Banner */}
        {isAccepted && recipientPhone ? (
          <Card style={styles.acceptedContactCard}>
            <View style={styles.acceptedHeaderRow}>
              <Ionicons name="checkmark-circle" size={24} color={colors.success} />
              <View style={{ flex: 1, marginLeft: spacing.sm }}>
                <Text style={styles.acceptedTitle}>You accepted this request</Text>
                <Text style={styles.acceptedSubtitle}>
                  Call {recipientName} and tell them when you will reach.
                </Text>
              </View>
            </View>

            <View style={styles.personRow}>
              <Avatar uri={recipientPhoto} name={recipientName} size={52} />
              <View style={{ flex: 1, marginLeft: spacing.md }}>
                <Text style={styles.personName}>{recipientName}</Text>
                <Text style={styles.personSub}>Family contact</Text>
              </View>
            </View>

            <View style={styles.addrBox}>
              <Ionicons name="location" size={16} color={colors.primaryRed} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.addrMain}>{place}</Text>
                {houseLine ? <Text style={styles.addrSub}>{houseLine}</Text> : null}
              </View>
              <TouchableOpacity onPress={openDirections} style={styles.dirBtn} activeOpacity={0.8}>
                <Ionicons name="navigate" size={14} color="#FFFFFF" />
                <Text style={styles.dirText}>Directions</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.phoneDisplayBox}>
              <Text style={styles.phoneLabel}>RECIPIENT CONTACT</Text>
              <Text style={styles.phoneNumberText}>{recipientPhone}</Text>
            </View>

            <View style={styles.actionContactRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => handleCall(recipientPhone)}
                style={[styles.contactBtn, styles.callBtn]}
              >
                <Ionicons name="call" size={18} color="#FFFFFF" />
                <Text style={styles.contactBtnText}>Call</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => handleWhatsApp(recipientPhone, recipientName)}
                style={[styles.contactBtn, styles.whatsappBtn]}
              >
                <MaterialCommunityIcons name="whatsapp" size={20} color="#FFFFFF" />
                <Text style={styles.contactBtnText}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
          </Card>
        ) : null}

        {/* Details List */}
        <Card style={styles.detailsCard}>
          <Text style={styles.sectionHeaderTitle}>Donation Overview</Text>

          <View style={styles.detailRow}>
            <View style={styles.detailIconBox}>
              <Ionicons name="location-outline" size={18} color={colors.primaryRed} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.detailLabel}>Where</Text>
              <Text style={styles.detailValue}>
                {place}
                {request.distanceKm != null ? ` (${formatDistance(request.distanceKm)})` : ''}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <View style={styles.detailIconBox}>
              <Ionicons name="water-outline" size={18} color={colors.primaryRed} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.detailLabel}>Units Required</Text>
              <Text style={styles.detailValue}>{request.unitsNeeded || 1} unit(s) of {typeLabel(request.requestType).toLowerCase()}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <View style={styles.detailIconBox}>
              <Ionicons name="time-outline" size={18} color={colors.primaryRed} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.detailLabel}>Required By</Text>
              <Text style={styles.detailValue}>
                {request.requiredBy ? formatDate(request.requiredBy) : 'As soon as possible'}
              </Text>
            </View>
          </View>

          {request.message ? (
            <View style={styles.detailRow}>
              <View style={styles.detailIconBox}>
                <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.primaryRed} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>Patient Room / Note</Text>
                <Text style={styles.messageNoteText}>"{request.message}"</Text>
              </View>
            </View>
          ) : null}
        </Card>

        {/* Map Preview of Recipient Vicinity */}
        <Card style={styles.mapCard}>
          <Text style={styles.sectionHeaderTitle}>Approximate Location</Text>
          <Text style={styles.mapSubtitle}>
            {isAccepted ? 'Exact pin shared with you.' : 'Approximate area. The exact pin and house address are shared after you accept.'}
          </Text>

          <View style={styles.mapWrapper}>
            {mapsEnabled ? (
            <MapView
              style={styles.map}
              initialRegion={{
                latitude: mapLat,
                longitude: mapLng,
                latitudeDelta: 0.05,
                longitudeDelta: 0.05,
              }}
              scrollEnabled={false}
              zoomEnabled={false}
            >
              <Circle
                center={{ latitude: mapLat, longitude: mapLng }}
                radius={1200}
                fillColor="rgba(220, 38, 38, 0.18)"
                strokeColor="#DC2626"
                strokeWidth={1.5}
              />
              <Marker
                coordinate={{ latitude: mapLat, longitude: mapLng }}
                title={request.city || 'Recipient Location'}
                description="Approximate vicinity"
              />
            </MapView>
            ) : (
              <MapFallback latitude={mapLat} longitude={mapLng} />
            )}
          </View>
        </Card>

        {/* After connecting: blood banks near the patient where the donor can give blood */}
        {isAccepted && (
          <NearbyBloodBanksCard latitude={exactLat ?? mapLat} longitude={exactLng ?? mapLng} forDonor />
        )}

        {/* Action Buttons if not accepted yet */}
        {!isAccepted && request.status === 'PENDING' && (
          <View style={styles.actionContainer}>
            <CustomButton tone="blood"
              title="Accept & Connect"
              onPress={() => handleAccept()}
              loading={acting}
              variant="primary"
              style={styles.acceptPrimaryBtn}
            />

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleReject}
              disabled={acting}
              style={styles.declineSecondaryBtn}
            >
              <Text style={styles.declineText}>Decline Request</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Medical disclaimer note */}
        <View style={styles.disclaimerContainer}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.muted} />
          <Text style={styles.disclaimerText}>
            MyCityZone is a direct peer-to-peer blood donation network. Never exchange money. Blood donation is a voluntary life-saving act.
          </Text>
        </View>
      </ScrollView>
      {photoGate.sheet}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  personRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  personName: { fontFamily: fontFamilies.extraBold, fontSize: 16, color: colors.navyDark },
  personSub: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, marginTop: 2 },
  addrBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: radii.sm, padding: spacing.sm,
    marginTop: spacing.md, borderWidth: 1, borderColor: '#E2E8F0',
  },
  addrMain: { fontFamily: fontFamilies.bold, fontSize: 13, color: colors.navyDark },
  addrSub: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.muted, marginTop: 2 },
  dirBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2563EB', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 6 },
  dirText: { fontFamily: fontFamilies.bold, fontSize: 12, color: '#FFFFFF', marginLeft: 4 },
  safeArea: {
    flex: 1,
    backgroundColor: colors.pageBg,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: spacing.xxxl,
  },
  heroCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bloodBadgeLarge: {
    width: 60,
    height: 60,
    borderRadius: radii.circle,
    backgroundColor: colors.primaryRed,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.redGlow,
  },
  bloodBadgeTextLarge: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 22,
    color: '#FFFFFF',
  },
  patientName: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 18,
    color: colors.navyDark,
    letterSpacing: -0.3,
  },
  unitsNeeded: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    color: colors.primaryDark,
    marginTop: 2,
  },
  timeAgoText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  acceptedContactCard: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    borderWidth: 1.5,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  acceptedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  acceptedTitle: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 16,
    color: '#15803D',
  },
  acceptedSubtitle: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: '#166534',
    marginTop: 2,
  },
  phoneDisplayBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    marginBottom: spacing.md,
  },
  phoneLabel: {
    fontFamily: fontFamilies.bold,
    fontSize: 11,
    color: colors.muted,
    letterSpacing: 0.5,
  },
  phoneNumberText: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 20,
    color: colors.navyDark,
    marginTop: 2,
  },
  actionContactRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  contactBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: radii.button,
    gap: 6,
  },
  callBtn: {
    backgroundColor: colors.success,
  },
  whatsappBtn: {
    backgroundColor: '#25D366',
  },
  contactBtnText: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  detailsCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  sectionHeaderTitle: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 16,
    color: colors.navyDark,
    marginBottom: spacing.md,
    letterSpacing: -0.3,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  detailIconBox: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.pageBg,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  detailLabel: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: colors.muted,
  },
  detailValue: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    color: colors.navyDark,
    marginTop: 2,
  },
  messageNoteText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: colors.ink,
    fontStyle: 'italic',
    marginTop: 2,
    lineHeight: 18,
  },
  mapCard: {
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  mapSubtitle: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: colors.muted,
    marginBottom: spacing.md,
    marginTop: -4,
  },
  mapWrapper: {
    height: 180,
    borderRadius: radii.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  actionContainer: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  acceptPrimaryBtn: {
    height: 54,
  },
  declineSecondaryBtn: {
    height: 48,
    borderRadius: radii.button,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  declineText: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    color: colors.muted,
  },
  disclaimerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.04)',
    padding: spacing.md,
    borderRadius: radii.sm,
    gap: spacing.sm,
  },
  disclaimerText: {
    fontFamily: fontFamilies.regular,
    fontSize: 11,
    color: colors.muted,
    flex: 1,
    lineHeight: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  errorTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 18,
    color: colors.navyDark,
    marginTop: spacing.md,
  },
  errorDesc: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 4,
  },
});

export default RequestDetailScreen;
