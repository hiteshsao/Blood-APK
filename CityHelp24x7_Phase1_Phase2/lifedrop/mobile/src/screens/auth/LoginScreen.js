import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';
import CustomButton from '../../components/CustomButton';
import InputField from '../../components/InputField';
import Card from '../../components/Card';
import OtpInput from '../../components/OtpInput';

const EMBLEM = require('../../../assets/brand-emblem.png');

const HIGHLIGHTS = [
  { icon: 'water', label: 'Blood help', set: 'mci' },
  { icon: 'storefront-outline', label: 'City directory', set: 'ion' },
  { icon: 'shield-checkmark-outline', label: 'SOS 24x7', set: 'ion' },
];

export const LoginScreen = ({ navigation }) => {
  const { login, sendOtp, verifyOtp } = useAuth();
  const insets = useSafeAreaInsets();

  // Mode: "password" | "otp"
  const [activeTab, setActiveTab] = useState('password');

  // Password Login State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState(null);

  // Email OTP Login State
  const [otpEmail, setOtpEmail] = useState('');
  const [otpStep, setOtpStep] = useState(1); // 1: email, 2: 6-digit code
  const [otpCode, setOtpCode] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState(null);
  const [countdown, setCountdown] = useState(0);

  const timerRef = useRef(null);

  // 60-second Resend countdown timer
  useEffect(() => {
    if (countdown > 0) {
      timerRef.current = setTimeout(() => {
        setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [countdown]);

  // Clean timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const formatErrorMessage = (err, defaultMsg) => {
    if (!err?.response) {
      return 'MyCityZone server is waking up or unreachable. Please wait a minute and try again.';
    }
    if (err.response.status === 429) {
      return 'Please wait before requesting another code.';
    }
    return err.response.data?.message || err.response.data?.error || defaultMsg;
  };

  // Password Submit
  const handlePasswordLogin = async () => {
    if (!email.trim() || !password) {
      setPasswordError('Please enter your email and password.');
      return;
    }

    try {
      setPasswordLoading(true);
      setPasswordError(null);
      await login({
        email: email.trim().toLowerCase(),
        password,
      });
      // AuthContext token change triggers automatic navigation
    } catch (err) {
      const d = err?.response?.data?.data;
      if (d?.code === 'EMAIL_NOT_VERIFIED') {
        navigation.navigate('VerifyEmail', { email: d.email });
        return;
      }
      setPasswordError(formatErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setPasswordLoading(false);
    }
  };

  // OTP Step 1: Send Code
  const handleSendOtp = async () => {
    const cleanEmail = otpEmail.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      setOtpError('Please enter a valid email address.');
      return;
    }

    try {
      setOtpSending(true);
      setOtpError(null);
      await sendOtp(cleanEmail);
      setOtpStep(2);
      setCountdown(60);
      setOtpCode('');
    } catch (err) {
      setOtpError(formatErrorMessage(err, 'Failed to send login code. Please try again.'));
    } finally {
      setOtpSending(false);
    }
  };

  // OTP Step 2: Resend Code
  const handleResendOtp = async () => {
    if (countdown > 0 || otpSending) return;
    await handleSendOtp();
  };

  // OTP Step 2: Verify Code
  const handleVerifyOtp = async () => {
    if (otpCode.length < 6) {
      setOtpError('Please enter the 6-digit code sent to your email.');
      return;
    }

    try {
      setOtpVerifying(true);
      setOtpError(null);
      await verifyOtp(otpEmail.trim().toLowerCase(), otpCode);
      // AuthContext saves to SecureStore and navigates
    } catch (err) {
      setOtpError(formatErrorMessage(err, 'Invalid or expired code'));
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleChangeEmail = () => {
    setOtpStep(1);
    setOtpCode('');
    setOtpError(null);
  };


  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Hero with brand logo */}
          <LinearGradient
            colors={colors.gradients.brandHero}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.hero, { paddingTop: insets.top + spacing.xl }]}
          >
            <View style={styles.heroGlowA} />
            <View style={styles.heroGlowB} />

            <View style={styles.logoRing}>
              <Image source={EMBLEM} style={styles.logoImage} resizeMode="contain" accessibilityLabel="MyCityZone logo" />
            </View>

            <View style={styles.brandRow}>
              <Text style={styles.brandLife}>MyCity</Text>
              <Text style={styles.brandDrop}>Zone</Text>
            </View>
            <Text style={styles.heroText}>Your city. Every help. One app.</Text>

            <View style={styles.highlightRow}>
              {HIGHLIGHTS.map((h) => (
                <View key={h.label} style={styles.highlight}>
                  <View style={styles.highlightIcon}>
                    {h.set === 'mci' ? (
                      <MaterialCommunityIcons name={h.icon} size={16} color="#FFFFFF" />
                    ) : (
                      <Ionicons name={h.icon} size={16} color="#FFFFFF" />
                    )}
                  </View>
                  <Text style={styles.highlightText}>{h.label}</Text>
                </View>
              ))}
            </View>
          </LinearGradient>

          <View style={styles.body}>
          {/* Form Card */}
          <Card style={styles.formCard}>
            <Text style={styles.welcomeTitle}>Welcome back</Text>
            <Text style={styles.welcomeSub}>Sign in to find help and services in your city</Text>

            {/* Segmented Mode Toggle: Password | Email code */}
            <View style={styles.tabContainer}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setActiveTab('password');
                  setPasswordError(null);
                }}
                style={[
                  styles.tabButton,
                  activeTab === 'password' && styles.tabButtonActive,
                ]}
              >
                <Feather
                  name="lock"
                  size={15}
                  color={activeTab === 'password' ? colors.navyDark : colors.muted}
                />
                <Text
                  style={[
                    styles.tabButtonText,
                    activeTab === 'password' && styles.tabButtonTextActive,
                  ]}
                >
                  Password
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setActiveTab('otp');
                  setOtpError(null);
                }}
                style={[
                  styles.tabButton,
                  activeTab === 'otp' && styles.tabButtonActive,
                ]}
              >
                <Feather
                  name="key"
                  size={15}
                  color={activeTab === 'otp' ? colors.navyDark : colors.muted}
                />
                <Text
                  style={[
                    styles.tabButtonText,
                    activeTab === 'otp' && styles.tabButtonTextActive,
                  ]}
                >
                  Email code
                </Text>
              </TouchableOpacity>
            </View>

            {/* TAB 1: Password Login */}
            {activeTab === 'password' && (
              <View>
                {passwordError && (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={18} color={colors.danger} />
                    <Text style={styles.errorBannerText}>{passwordError}</Text>
                  </View>
                )}

                <InputField
                  label="Email Address"
                  placeholder="you@example.com"
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (passwordError) setPasswordError(null);
                  }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  leftIcon={<Feather name="mail" size={18} color={colors.muted} />}
                />

                <InputField
                  label="Password"
                  placeholder="Enter your password"
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (passwordError) setPasswordError(null);
                  }}
                  isPassword
                  leftIcon={<Feather name="lock" size={18} color={colors.muted} />}
                />

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => navigation.navigate('ForgotPassword', { email })}
                  style={styles.forgotLink}
                >
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </TouchableOpacity>

                <CustomButton
                  title="Sign In"
                  onPress={handlePasswordLogin}
                  loading={passwordLoading}
                  variant="primary"
                  style={styles.submitBtn}
                />
              </View>
            )}

            {/* TAB 2: Email OTP Login */}
            {activeTab === 'otp' && (
              <View>
                {otpError && (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={18} color={colors.danger} />
                    <Text style={styles.errorBannerText}>{otpError}</Text>
                  </View>
                )}

                {/* STEP 1: Enter Email */}
                {otpStep === 1 && (
                  <View>
                    <InputField
                      label="Registered Email Address"
                      placeholder="you@example.com"
                      value={otpEmail}
                      onChangeText={(text) => {
                        setOtpEmail(text);
                        if (otpError) setOtpError(null);
                      }}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      leftIcon={<Feather name="mail" size={18} color={colors.muted} />}
                    />
                    <Text style={styles.otpHelperText}>
                      We will email you a 6-digit login code. No password needed.
                    </Text>

                    <CustomButton
                      title="Send code"
                      onPress={handleSendOtp}
                      loading={otpSending}
                      variant="primary"
                      style={styles.submitBtn}
                    />
                  </View>
                )}

                {/* STEP 2: Enter 6-digit Code */}
                {otpStep === 2 && (
                  <View>
                    <View style={styles.otpHeaderInfo}>
                      <Text style={styles.otpSentToText}>
                        We sent a 6 digit code to{' '}
                        <Text style={styles.otpSentEmail}>{otpEmail}</Text>
                      </Text>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={handleChangeEmail}
                        style={styles.changeEmailBtn}
                      >
                        <Feather name="arrow-left" size={14} color={colors.brand.main} />
                        <Text style={styles.changeEmailText}>Change email</Text>
                      </TouchableOpacity>
                    </View>

                    <OtpInput
                      code={otpCode}
                      onChangeCode={(code) => {
                        setOtpCode(code);
                        if (otpError) setOtpError(null);
                      }}
                      length={6}
                      disabled={otpVerifying}
                    />

                    <CustomButton
                      title="Verify and sign in"
                      onPress={handleVerifyOtp}
                      loading={otpVerifying}
                      disabled={otpCode.length < 6 || otpVerifying}
                      variant="primary"
                      style={styles.submitBtn}
                    />

                    <View style={styles.resendContainer}>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={handleResendOtp}
                        disabled={countdown > 0 || otpSending}
                      >
                        <Text
                          style={[
                            styles.resendText,
                            countdown > 0 && styles.resendTextDisabled,
                          ]}
                        >
                          {countdown > 0
                            ? `Resend code (${countdown}s)`
                            : 'Resend code'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}

            <View style={styles.trustRow}>
              <Ionicons name="lock-closed" size={12} color={colors.success} />
              <Text style={styles.trustText}>Secure sign-in. Your details stay private.</Text>
            </View>
          </Card>

          {/* Switch to Register */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New to MyCityZone? </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => navigation.navigate('Register')}
            >
              <Text style={styles.registerLink}>Create an account</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.poweredBy}>by City Ads Solution</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  forgotLink: {
    alignSelf: 'flex-end',
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
    paddingVertical: 4,
  },
  forgotText: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    color: colors.brand.main,
  },
  safeArea: {
    flex: 1,
    backgroundColor: colors.pageBg,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.xxl,
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: 64,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  heroGlowA: {
    position: 'absolute', width: 220, height: 220, borderRadius: 110,
    backgroundColor: 'rgba(255,255,255,0.08)', top: -70, right: -60,
  },
  heroGlowB: {
    position: 'absolute', width: 160, height: 160, borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.06)', bottom: -40, left: -50,
  },
  logoRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FFFFFF',
    padding: 4,
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 44,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLife: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 30,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  brandDrop: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 30,
    color: '#FECACA',
    letterSpacing: -0.5,
  },
  heroText: {
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    marginTop: 2,
  },
  highlightRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.lg,
    gap: 8,
  },
  highlight: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 999,
    paddingVertical: 5,
    paddingLeft: 5,
    paddingRight: 10,
  },
  highlightIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },
  highlightText: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  body: {
    paddingHorizontal: spacing.screenPadding,
    marginTop: -40,
  },
  welcomeTitle: {
    fontFamily: fontFamilies.extraBold,
    fontSize: 20,
    color: colors.navyDark,
    letterSpacing: -0.3,
  },
  welcomeSub: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
    marginBottom: spacing.lg,
  },
  formCard: {
    padding: spacing.xl,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
    gap: 5,
  },
  trustText: {
    fontFamily: fontFamilies.medium,
    fontSize: 11.5,
    color: colors.muted,
  },
  poweredBy: {
    fontFamily: fontFamilies.medium,
    fontSize: 11,
    color: colors.lightMuted,
    textAlign: 'center',
    marginTop: spacing.md,
    letterSpacing: 0.3,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: radii.button,
    padding: 3,
    marginBottom: spacing.lg,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radii.button - 2,
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    ...shadows.card,
  },
  tabButtonText: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    color: colors.muted,
  },
  tabButtonTextActive: {
    fontFamily: fontFamilies.bold,
    color: colors.navyDark,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.urgent.bg,
    borderColor: colors.status.urgent.border,
    borderWidth: 1,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  errorBannerText: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    color: colors.danger,
    flex: 1,
  },
  otpHelperText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
    marginBottom: spacing.xs,
  },
  otpHeaderInfo: {
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  otpSentToText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: colors.navyDark,
    textAlign: 'center',
  },
  otpSentEmail: {
    fontFamily: fontFamilies.bold,
    color: colors.navyDark,
  },
  changeEmailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    paddingVertical: 2,
  },
  changeEmailText: {
    fontFamily: fontFamilies.bold,
    fontSize: 12,
    color: colors.brand.main,
  },
  resendContainer: {
    alignItems: 'center',
    marginTop: spacing.md,
  },
  resendText: {
    fontFamily: fontFamilies.bold,
    fontSize: 13,
    color: colors.brand.main,
  },
  resendTextDisabled: {
    color: colors.muted,
    fontFamily: fontFamilies.medium,
  },
  submitBtn: {
    marginTop: spacing.md,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xl,
    flexWrap: 'wrap',
  },
  footerText: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: colors.muted,
  },
  registerLink: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    color: colors.brand.main,
  },
});

export default LoginScreen;
