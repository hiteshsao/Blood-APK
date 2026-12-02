import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, Text, Animated, Easing, Platform, Dimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

const NATIVE = Platform.OS !== 'web';
const INTRO_MS = 1400; // the intro always plays at least this long

const LOGO = require('../../../assets/brand-logo.png'); // City Ads Solution / MYCITYZONES (1600 x 517)
const EMBLEM = require('../../../assets/brand-emblem.png'); // round city emblem
const LOGO_RATIO = 517 / 1600;
const TEAL = '#003131';

const CHIPS = [
  { icon: 'water', label: 'Blood', color: colors.modules.blood.main },
  { icon: 'storefront', label: 'Business', color: colors.brand.main },
  { icon: 'book', label: 'Directory', color: TEAL },
];

const timing = (value, toValue, duration, delay = 0, easing = Easing.out(Easing.cubic), native = NATIVE) =>
  Animated.timing(value, { toValue, duration, delay, easing, useNativeDriver: native });

/**
 * Animated opening screen with the City Ads Solution / MYCITYZONES logo.
 *  1. The round emblem spins and springs in at the centre, with red pulse rings.
 *  2. It slides left while the "City Ads Solution / MYCITYZONES" banner unrolls from behind it.
 *  3. Tagline and module chips rise in.
 * When `ready` is true AND the intro has played, it fades/zooms out and calls `onFinish`.
 * Without `onFinish` it just stays on screen (static use while fonts load).
 */
export const SplashScreen = ({ ready = false, onFinish }) => {
  const screenW = Dimensions.get('window').width;
  const logoW = Math.min(screenW * 0.88, 420);
  const logoH = logoW * LOGO_RATIO; // emblem diameter == logo height

  const pop = useRef(new Animated.Value(0)).current; // emblem scale / spin (native)
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current; // banner unroll + slide (JS driver: animates width)
  const tagline = useRef(new Animated.Value(0)).current;
  const chips = useRef(CHIPS.map(() => new Animated.Value(0))).current;
  const exit = useRef(new Animated.Value(0)).current;
  const introDone = useRef(false);
  const exiting = useRef(false);
  const readyRef = useRef(ready);
  readyRef.current = ready;

  const runExit = () => {
    if (exiting.current || !onFinish) return;
    exiting.current = true;
    timing(exit, 1, 250, 0, Easing.in(Easing.cubic)).start(() => onFinish());
  };

  useEffect(() => {
    const pulse = (v, delay) =>
      Animated.loop(
        Animated.sequence([Animated.delay(delay), timing(v, 1, 1100, 0, Easing.out(Easing.quad)), timing(v, 0, 0)])
      );
    const p1 = pulse(ring1, 80);
    const p2 = pulse(ring2, 550);
    p1.start();
    p2.start();

    Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 7, tension: 140, useNativeDriver: NATIVE }),
      Animated.parallel([
        timing(reveal, 1, 450, 0, Easing.inOut(Easing.cubic), false),
        timing(tagline, 1, 300, 250),
        Animated.stagger(
          60,
          chips.map((c) => Animated.spring(c, { toValue: 1, friction: 6, tension: 140, useNativeDriver: NATIVE }))
        ),
      ]),
    ]).start();

    const t = setTimeout(() => {
      introDone.current = true;
      if (readyRef.current) runExit();
    }, INTRO_MS);

    return () => {
      clearTimeout(t);
      p1.stop();
      p2.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready && introDone.current) runExit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const ringStyle = (v) => ({
    opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.5, 0] }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 2.1] }) }],
  });
  const rise = (v, from = 14) => ({
    opacity: v,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
  });

  // Emblem starts centred on screen and slides to the logo's left edge while the banner unrolls.
  const slideX = reveal.interpolate({ inputRange: [0, 1], outputRange: [(logoW - logoH) / 2, 0] });
  const clipW = reveal.interpolate({ inputRange: [0, 1], outputRange: [logoW * 0.285, logoW] });

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.blob, styles.blobTop]} />
      <View style={[styles.blob, styles.blobBottom]} />

      <Animated.View
        style={[
          styles.content,
          {
            opacity: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            transform: [{ scale: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }],
          },
        ]}
      >
        <Animated.View style={{ width: logoW, height: logoH, transform: [{ translateX: slideX }] }}>
          {/* Banner: the full logo, clipped from the left and unrolled */}
          <Animated.View style={[styles.clip, { width: clipW, height: logoH }]}>
            <Animated.Image source={LOGO} style={{ width: logoW, height: logoH }} resizeMode="contain" />
          </Animated.View>

          {/* Pulse rings + emblem on top */}
          <View style={[styles.emblemArea, { width: logoH, height: logoH }]} pointerEvents="none">
            <Animated.View style={[styles.ring, { width: logoH, height: logoH, borderRadius: logoH / 2 }, ringStyle(ring1)]} />
            <Animated.View style={[styles.ring, { width: logoH, height: logoH, borderRadius: logoH / 2 }, ringStyle(ring2)]} />
            <Animated.Image
              source={EMBLEM}
              resizeMode="contain"
              style={{
                width: logoH,
                height: logoH,
                opacity: pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
                transform: [
                  { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) },
                  { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-200deg', '0deg'] }) },
                ],
              }}
            />
          </View>
        </Animated.View>

        <Animated.Text style={[styles.tagline, rise(tagline)]}>Your city. Every help. One app.</Animated.Text>

        <View style={styles.chipsRow}>
          {CHIPS.map((c, i) => (
            <Animated.View
              key={c.label}
              style={[
                styles.chip,
                { opacity: chips[i], transform: [{ scale: chips[i].interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] },
              ]}
            >
              <View style={styles.chipIcon}>
                <Ionicons name={c.icon} size={18} color={c.color} />
              </View>
              <Text style={styles.chipText}>{c.label}</Text>
            </Animated.View>
          ))}
        </View>
      </Animated.View>

      <Animated.Text style={[styles.footer, { opacity: tagline }]}>Raigarh, Chhattisgarh</Animated.Text>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  blob: { position: 'absolute', borderRadius: 999 },
  blobTop: { width: 320, height: 320, top: -130, right: -120, backgroundColor: 'rgba(0,49,49,0.06)' },
  blobBottom: { width: 260, height: 260, bottom: -100, left: -100, backgroundColor: 'rgba(220,38,38,0.06)' },
  content: { alignItems: 'center' },
  clip: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  emblemArea: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 2, borderColor: colors.brand.main },
  tagline: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 15,
    color: TEAL,
    marginTop: spacing.xl,
  },
  chipsRow: { flexDirection: 'row', marginTop: spacing.xxl },
  chip: { alignItems: 'center', marginHorizontal: 12 },
  chipIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: '#F4F7F7',
    borderWidth: 1,
    borderColor: '#E2E8E8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontFamily: fontFamilies.semiBold, fontSize: 11, color: TEAL, marginTop: 6 },
  footer: {
    position: 'absolute',
    bottom: 44,
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    letterSpacing: 0.4,
    color: '#5B7373',
  },
});

export default SplashScreen;
