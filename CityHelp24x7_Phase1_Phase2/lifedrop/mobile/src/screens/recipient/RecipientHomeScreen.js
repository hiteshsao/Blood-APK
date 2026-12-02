import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import recipientApi from '../../api/recipientApi';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';
import { LinearGradient } from 'expo-linear-gradient';
import Card from '../../components/Card';
import StatusBadge from '../../components/StatusBadge';
import CustomButton from '../../components/CustomButton';
import Loader from '../../components/Loader';
import NotificationBell from '../../components/NotificationBell';
import SosBottomSheet from '../../components/SosBottomSheet';
import { formatTimeAgo } from '../../utils/formatters';
import { typeLabel } from '../../components/RequestTypeToggle';
import { LAUNCH_AREA } from '../../config/launchArea';

export const RecipientHomeScreen = ({ navigation }) => {
  const { user, refreshUser } = useAuth();
  const [requests, setRequests] = useState([]);
  const [activeSos, setActiveSos] = useState(null);
  const [sosSheetVisible, setSosSheetVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchRecipientData = useCallback(async () => {
    try {
      setError(null);
      const data = await recipientApi.getMyRequests();
      setRequests(data);

      try {
        const active = await recipientApi.getActiveSos();
        setActiveSos(active);
      } catch {
        // ignore
      }
    } catch (err) {
      console.log('[RecipientHome Error]', err?.response?.data || err?.message);
      setError(err?.response?.data?.message || 'Failed to load requests.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchRecipientData();
  }, [fetchRecipientData]);

  const onRefresh = () => {
    setRefreshing(true);
    refreshUser();
    fetchRecipientData();
  };

  const latestRequest = requests.length > 0 ? requests[0] : null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primaryRed]}
            tintColor={colors.primaryRed}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header: Greeting & Role Badge */}
        <View style={styles.topBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greetingText}>Welcome,</Text>
            <Text style={styles.userNameText}>{user?.name || 'friend'} 👋</Text>
            <Text style={styles.userCityText}>📍 {user?.city || LAUNCH_AREA.label}</Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <NotificationBell style={{ marginRight: 10 }} />
            <View style={styles.roleBadgeBox}>
              <Text style={styles.roleBadgeText}>RECIPIENT</Text>
            </View>
          </View>
        </View>

        {error && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={16} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* 1. Large "Request Blood" Primary Card */}
        <Card style={styles.primaryRequestCard} variant="pink">
          <View style={styles.primaryRequestHeader}>
            <View style={styles.waterDropIconBox}>
              <Ionicons name="water" size={30} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={styles.primaryRequestTitle}>Need Blood Urgently?</Text>
              <Text style={styles.primaryRequestSubtitle}>
                Zero intermediaries: Connect directly with nearby verified donors in minutes.
              </Text>
            </View>
          </View>

          <CustomButton tone="blood"
            title="Request Blood"
            icon={<Ionicons name="add-circle" size={20} color="#FFFFFF" />}
            onPress={() => navigation.navigate('CreateRequest', { urgency: 'NORMAL' })}
            variant="primary"
            style={styles.requestButton}
          />
        </Card>

        {/* Active SOS In-Progress Banner (if any) */}
        {activeSos && (
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() =>
              navigation.navigate('SosStatus', {
                requestId: activeSos.id,
                donorsNotified: activeSos.matchedDonorCount,
                radiusKm: activeSos.radiusKm,
              })
            }
            style={styles.activeSosBanner}
          >
            <View style={styles.activeSosPulseDot} />
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.activeSosTitle}>🚨 ACTIVE SOS BROADCAST IN PROGRESS</Text>
              <Text style={styles.activeSosSubtitle}>
                Request #{activeSos.id} • {activeSos.matchedDonorCount || 0} donors notified ({activeSos.status}) • Tap for Live Status
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#991B1B" />
          </TouchableOpacity>
        )}

        {/* 2. EMERGENCY SOS Button (Red gradient, glow, alert icon) */}
        <View style={styles.sosSection}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setSosSheetVisible(true)}
            style={styles.sosGlowWrapper}
          >
            <LinearGradient
              colors={['#EF4444', '#DC2626', '#991B1B']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.sosGradientButton}
            >
              <View style={styles.sosIconCircle}>
                <Ionicons name="warning" size={24} color="#DC2626" />
              </View>
              <View style={styles.sosTextContainer}>
                <Text style={styles.sosButtonMainText}>EMERGENCY SOS BROADCAST</Text>
                <Text style={styles.sosButtonSubText}>
                  Instant 25 km high-priority donor alert • Tap to configure
                </Text>
              </View>
              <Ionicons name="flash" size={20} color="#FEF08A" />
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Explore Nearby Donors Quick Banner */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => navigation.navigate('NearbyDonors')}
          style={styles.mapBannerCard}
        >
          <View style={styles.mapBannerContent}>
            <View style={styles.mapIconCircle}>
              <Ionicons name="map" size={22} color={colors.primaryRed} />
            </View>
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text style={styles.mapBannerTitle}>Find Donors On Live Map</Text>
              <Text style={styles.mapBannerDesc}>
                View real-time compatible donors within 5 km, 10 km, or 25 km.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.primaryRed} />
          </View>
        </TouchableOpacity>

        {/* 3. Latest Request Status Card */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Latest Request Status</Text>
          {requests.length > 0 && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => navigation.navigate('My Requests')}
            >
              <Text style={styles.viewAllText}>All Requests ({requests.length})</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <Loader message="Loading latest request status..." />
        ) : latestRequest ? (
          <Card
            style={styles.latestCard}
            onPress={() =>
              navigation.navigate('RequestStatus', { requestId: latestRequest.id })
            }
          >
            <View style={styles.latestCardTop}>
              <View style={styles.bloodCircle}>
                <Text style={styles.bloodCircleText}>{latestRequest.bloodGroup}</Text>
              </View>

              <View style={{ flex: 1, marginLeft: spacing.md }}>
                <Text style={styles.latestPatientName}>
                  Patient: {latestRequest.patientName}
                </Text>
                <Text style={styles.latestUnits}>
                  {latestRequest.unitsNeeded || 1} unit(s) {typeLabel(latestRequest.requestType).toLowerCase()} • 📍 {latestRequest.mohalla || latestRequest.city || LAUNCH_AREA.city}
                </Text>
                <Text style={styles.latestTimeAgo}>
                  Created {formatTimeAgo(latestRequest.createdAt)}
                </Text>
              </View>

              <StatusBadge status={latestRequest.status} size="sm" />
            </View>

            {/* Accepted Donor Contact Info if Available */}
            {latestRequest.acceptedDonor ? (
              <View style={styles.acceptedDonorBox}>
                <Ionicons name="checkmark-circle" size={22} color={colors.success} />
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <Text style={styles.donorNameText}>
                    Accepted by {latestRequest.acceptedDonor.name}
                  </Text>
                  <Text style={styles.donorPhoneText}>
                    📞 {latestRequest.acceptedDonor.phone || 'Phone number available'}
                  </Text>
                </View>

                {latestRequest.acceptedDonor.phone && (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => Linking.openURL(`tel:${latestRequest.acceptedDonor.phone}`)}
                    style={styles.quickCallBtn}
                  >
                    <Ionicons name="call" size={15} color="#FFFFFF" />
                    <Text style={styles.quickCallText}>Call</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : latestRequest.status === 'PENDING' ? (
              <View style={styles.matchedCountBox}>
                <Ionicons name="radio-outline" size={16} color={colors.primaryRed} />
                <Text style={styles.matchedCountText}>
                  {latestRequest.matchedDonorCount != null
                    ? `${latestRequest.matchedDonorCount} nearby compatible donors notified.`
                    : 'Searching for nearby donors...'}
                </Text>
              </View>
            ) : null}

            <View style={styles.cardTrackFooter}>
              <Text style={styles.trackDetailsText}>View Live Timeline & Actions</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.primaryRed} />
            </View>
          </Card>
        ) : (
          <Card style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="medkit-outline" size={32} color={colors.primaryRed} />
            </View>
            <Text style={styles.emptyCardTitle}>No Active Blood Requests</Text>
            <Text style={styles.emptyCardDesc}>
              When you or a family member needs blood, tap "Request Blood" or "EMERGENCY SOS" above to broadcast an instant alert.
            </Text>
          </Card>
        )}

        {/* 4. Short "How It Works" Strip */}
        <Card style={styles.howItWorksCard}>
          <Text style={styles.howItWorksTitle}>How MyCityZone Works</Text>
          <Text style={styles.howItWorksSubtitle}>
            100% Direct Peer-to-Peer Blood Connection
          </Text>

          <View style={styles.stepsRow}>
            {/* Step 1 */}
            <View style={styles.stepItem}>
              <View style={styles.stepNumCircle}>
                <Text style={styles.stepNumText}>1</Text>
              </View>
              <Text style={styles.stepTitle}>Request</Text>
              <Text style={styles.stepDesc}>State blood type & location pin</Text>
            </View>

            <View style={styles.stepConnector} />

            {/* Step 2 */}
            <View style={styles.stepItem}>
              <View style={styles.stepNumCircle}>
                <Text style={styles.stepNumText}>2</Text>
              </View>
              <Text style={styles.stepTitle}>Alert</Text>
              <Text style={styles.stepDesc}>Eligible donors alerted nearby</Text>
            </View>

            <View style={styles.stepConnector} />

            {/* Step 3 */}
            <View style={styles.stepItem}>
              <View style={styles.stepNumCircle}>
                <Text style={styles.stepNumText}>3</Text>
              </View>
              <Text style={styles.stepTitle}>Connect</Text>
              <Text style={styles.stepDesc}>Donor accepts & coordinates</Text>
            </View>
          </View>

          <View style={styles.zeroIntermediariesStrip}>
            <Ionicons name="shield-checkmark" size={14} color={colors.muted} />
            <Text style={styles.zeroIntermediariesText}>
              Zero intermediaries: Direct peer-to-peer voluntary donor network, zero administrative fees.
            </Text>
          </View>
        </Card>
      </ScrollView>

      {/* SOS Bottom Sheet Confirmation */}
      <SosBottomSheet
        visible={sosSheetVisible}
        onClose={() => setSosSheetVisible(false)}
        user={user}
        onSosDispatched={(sosResult) => {
          fetchRecipientData();
          navigation.navigate('SosStatus', {
            requestId: sosResult.requestId,
            donorsNotified: sosResult.donorsNotified,
            radiusKm: sosResult.radiusKm,
          });
        }}
      />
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
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  greetingText: {
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    color: colors.muted,
  },
  userNameText: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 22,
    color: colors.navyDark,
    letterSpacing: -0.5,
  },
  userCityText: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  roleBadgeBox: {
    backgroundColor: '#EFF6FF',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  roleBadgeText: {
    fontFamily: fontFamilies.bold,
    fontSize: 11,
    color: '#2563EB',
    letterSpacing: 0.5,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    padding: spacing.sm,
    borderRadius: radii.sm,
    marginBottom: spacing.sm,
  },
  errorText: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: colors.danger,
    marginLeft: 6,
    flex: 1,
  },
  primaryRequestCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  primaryRequestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  waterDropIconBox: {
    width: 52,
    height: 52,
    borderRadius: radii.button,
    backgroundColor: colors.primaryRed,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.redGlow,
  },
  primaryRequestTitle: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 18,
    color: colors.navyDark,
    letterSpacing: -0.3,
  },
  primaryRequestSubtitle: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: colors.muted,
    marginTop: 3,
    lineHeight: 18,
  },
  requestButton: {
    marginTop: 2,
  },
  activeSosBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#EF4444',
    padding: spacing.md,
    borderRadius: radii.md,
    marginBottom: spacing.md,
    ...shadows.redGlow,
  },
  activeSosPulseDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#DC2626',
  },
  activeSosTitle: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 12,
    color: '#991B1B',
    letterSpacing: 0.5,
  },
  activeSosSubtitle: {
    fontFamily: fontFamilies.medium,
    fontSize: 11,
    color: '#B91C1C',
    marginTop: 2,
  },
  sosSection: {
    marginBottom: spacing.md,
  },
  sosGlowWrapper: {
    borderRadius: radii.card,
    overflow: 'hidden',
    ...shadows.sosGlow,
  },
  sosGradientButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: radii.card,
  },
  sosIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  sosTextContainer: {
    flex: 1,
    marginLeft: spacing.md,
  },
  sosButtonMainText: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 15,
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  sosButtonSubText: {
    fontFamily: fontFamilies.medium,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 2,
  },
  sosButton: {
    ...shadows.sosGlow,
  },
  sosCaption: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: colors.primaryDark,
    textAlign: 'center',
    marginTop: 6,
    letterSpacing: -0.1,
  },
  mapBannerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.card,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderPink,
    ...shadows.cardSoft,
  },
  mapBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mapIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF1F1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapBannerTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    color: colors.navyDark,
  },
  mapBannerDesc: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 17,
    color: colors.navyDark,
    letterSpacing: -0.3,
  },
  viewAllText: {
    fontFamily: fontFamilies.bold,
    fontSize: 13,
    color: colors.primaryRed,
  },
  latestCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  latestCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bloodCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryRed,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.redGlow,
  },
  bloodCircleText: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  latestPatientName: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 15,
    color: colors.navyDark,
  },
  latestUnits: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  latestTimeAgo: {
    fontFamily: fontFamilies.regular,
    fontSize: 11,
    color: colors.lightMuted,
    marginTop: 1,
  },
  acceptedDonorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: spacing.md,
    borderRadius: radii.sm,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  donorNameText: {
    fontFamily: fontFamilies.bold,
    fontSize: 13,
    color: '#15803D',
  },
  donorPhoneText: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: '#166534',
    marginTop: 1,
  },
  quickCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.success,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
  },
  quickCallText: {
    fontFamily: fontFamilies.bold,
    fontSize: 12,
    color: '#FFFFFF',
    marginLeft: 4,
  },
  matchedCountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1F1',
    padding: spacing.sm,
    borderRadius: radii.sm,
    marginTop: spacing.md,
  },
  matchedCountText: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: colors.primaryRed,
    marginLeft: 6,
  },
  cardTrackFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  trackDetailsText: {
    fontFamily: fontFamilies.bold,
    fontSize: 13,
    color: colors.primaryRed,
  },
  emptyCard: {
    alignItems: 'center',
    padding: spacing.xl,
    marginBottom: spacing.md,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFF1F1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  emptyCardTitle: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 16,
    color: colors.navyDark,
    marginBottom: spacing.xs,
  },
  emptyCardDesc: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 18,
  },
  howItWorksCard: {
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  howItWorksTitle: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 16,
    color: colors.navyDark,
  },
  howItWorksSubtitle: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: colors.primaryRed,
    marginBottom: spacing.lg,
  },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
  },
  stepNumCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primaryRed,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  stepNumText: {
    fontFamily: fontFamilies.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  stepTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 13,
    color: colors.navyDark,
    marginBottom: 2,
  },
  stepDesc: {
    fontFamily: fontFamilies.regular,
    fontSize: 11,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 14,
  },
  stepConnector: {
    width: 16,
    height: 2,
    backgroundColor: colors.borderPink,
    marginTop: 14,
  },
  zeroIntermediariesStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: spacing.sm,
    borderRadius: radii.sm,
    marginTop: spacing.lg,
  },
  zeroIntermediariesText: {
    fontFamily: fontFamilies.regular,
    fontSize: 11,
    color: colors.muted,
    marginLeft: 6,
    flex: 1,
  },
});

export default RecipientHomeScreen;
