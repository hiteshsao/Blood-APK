import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, Platform, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import requestApi from '../api/requestApi';
import { useAuth } from '../context/AuthContext';
import { isDonorUser } from '../utils/userRoles';
import { navigate } from '../navigation/navigationRef';
import { typeLabel } from './RequestTypeToggle';
import { useLocation } from '../hooks/useLocation';

/**
 * Full-screen blood request alert for donors (red SOS style when urgent).
 * Opens when a new-request push arrives while the app is open, and also from polling
 * the donor feed (every 30 s and when the app comes back), so it works even before FCM is set up.
 * It also keeps the donor's location fresh on the server (every 30 min), which is how
 * the server finds donors near a patient.
 */

const SEEN_KEY = 'mcz_sos_seen';
const POLL_MS = 30000;
const MAX_AGE_MS = 6 * 60 * 60 * 1000; // same as the push TTL
const VIBRATE = [0, 600, 300, 600, 300, 600];

let listener = null;
/** Called from the push listener with the notification's data payload. */
export function showSosAlert(data) {
  if (listener && data?.requestId) listener(data);
}

const groupLabel = (g) =>
  g ? String(g).replace('_POSITIVE', '+').replace('_NEGATIVE', '-') : '';

const readSeen = async () => {
  try {
    const raw = Platform.OS === 'web' ? window.localStorage.getItem(SEEN_KEY) : await SecureStore.getItemAsync(SEEN_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
};

const saveSeen = async (set) => {
  const raw = JSON.stringify([...set].slice(-100));
  try {
    if (Platform.OS === 'web') window.localStorage.setItem(SEEN_KEY, raw);
    else await SecureStore.setItemAsync(SEEN_KEY, raw);
  } catch {
    // not critical
  }
};

/** Push data and feed rows have different shapes; make one. */
const normalize = (d) => ({
  requestId: Number(d.requestId),
  bloodGroup: groupLabel(d.bloodGroup),
  requestType: d.requestType || 'BLOOD',
  units: d.units ?? d.unitsNeeded,
  urgent: d.urgency === 'URGENT',
  hospital: d.hospital,
  mohalla: d.mohalla || d.city,
  distanceKm: d.distanceKm,
  patientName: d.patientName,
});

export default function SosAlertPopup() {
  const { user, isAuthenticated } = useAuth();
  const donor = isAuthenticated && isDonorUser(user);
  useLocation({ autoSyncDonor: true });
  const [queue, setQueue] = useState([]);
  const seenRef = useRef(null);

  const enqueue = useCallback(async (raw) => {
    if (!seenRef.current) seenRef.current = await readSeen();
    const alert = normalize(raw);
    if (!alert.requestId || seenRef.current.has(alert.requestId)) return;
    setQueue((q) => {
      if (q.some((a) => a.requestId === alert.requestId)) return q;
      if (q.length === 0) Vibration.vibrate(VIBRATE);
      return [...q, alert];
    });
  }, []);

  // Pushes received while the app is open
  useEffect(() => {
    if (!donor) return undefined;
    listener = enqueue;
    return () => {
      if (listener === enqueue) listener = null;
    };
  }, [donor, enqueue]);

  // Polling fallback: new, still-pending requests in my feed
  useEffect(() => {
    if (!donor) return undefined;
    let alive = true;
    const check = async () => {
      try {
        const rows = await requestApi.getIncomingRequests();
        if (!alive) return;
        const now = Date.now();
        rows
          .filter((r) => r.myResponseStatus === 'PENDING')
          .filter((r) => !r.createdAt || now - new Date(r.createdAt).getTime() < MAX_AGE_MS)
          .forEach(enqueue);
      } catch {
        // offline or server waking up: try next time
      }
    };
    check();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') check();
    }, POLL_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [donor, enqueue]);

  const current = queue[0];

  const close = useCallback(
    async (openDetail) => {
      if (!current) return;
      Vibration.cancel();
      seenRef.current = seenRef.current || new Set();
      seenRef.current.add(current.requestId);
      saveSeen(seenRef.current);
      setQueue((q) => q.slice(1));
      if (openDetail) navigate('RequestDetail', { requestId: current.requestId });
    },
    [current]
  );

  if (!current) return null;
  const what = typeLabel(current.requestType).toLowerCase();
  const place = [current.hospital, current.mohalla].filter(Boolean).join(', ');

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => close(false)}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityRole="alert" accessibilityLabel={`${current.urgent ? 'SOS. ' : ''}${current.bloodGroup} ${what} needed`}>
          <View style={styles.header}>
            <View style={styles.sosPill}>
              <Ionicons name="alert-circle" size={16} color="#fff" />
              <Text style={styles.sosText}>{current.urgent ? 'SOS ALERT' : 'BLOOD REQUEST'}</Text>
            </View>
            {queue.length > 1 && <Text style={styles.more}>+{queue.length - 1} more</Text>}
          </View>

          <View style={styles.groupCircle}>
            <Text style={styles.groupText}>{current.bloodGroup || '?'}</Text>
          </View>

          <Text style={styles.title}>
            {current.bloodGroup} {what} needed{current.urgent ? ' now' : ''}
          </Text>
          <Text style={styles.units}>
            {current.units ? `${current.units} unit(s)` : current.urgent ? 'Urgent' : ''}
            {current.distanceKm != null ? `  ·  ${Number(current.distanceKm).toFixed(1)} km away` : ''}
          </Text>

          {!!place && (
            <View style={styles.placeRow}>
              <Ionicons name="location" size={16} color="#B91C1C" />
              <Text style={styles.place}>{place}</Text>
            </View>
          )}

          <Text style={styles.note}>A patient near you needs help. If you can donate, tap below to see details.</Text>

          <Pressable style={({ pressed }) => [styles.help, pressed && { opacity: 0.85 }]} onPress={() => close(true)} accessibilityRole="button">
            <Ionicons name="heart" size={18} color="#fff" />
            <Text style={styles.helpText}>I can help</Text>
          </Pressable>
          <Pressable style={styles.later} onPress={() => close(false)} accessibilityRole="button">
            <Text style={styles.laterText}>Not now</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(127,29,29,0.82)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 380, backgroundColor: '#fff', borderRadius: 28, padding: 24, alignItems: 'center' },
  header: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sosPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#DC2626', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  sosText: { color: '#fff', fontWeight: '900', letterSpacing: 1, fontSize: 12 },
  more: { color: '#64748B', fontWeight: '700', fontSize: 12 },
  groupCircle: { marginTop: 18, width: 96, height: 96, borderRadius: 48, backgroundColor: '#FEE2E2', borderWidth: 4, borderColor: '#FECACA', alignItems: 'center', justifyContent: 'center' },
  groupText: { fontSize: 34, fontWeight: '900', color: '#B91C1C' },
  title: { marginTop: 16, fontSize: 22, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  units: { marginTop: 4, fontSize: 14, fontWeight: '700', color: '#475569' },
  placeRow: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF5F5', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  place: { color: '#0F172A', fontWeight: '700', fontSize: 14, flexShrink: 1 },
  note: { marginTop: 14, color: '#64748B', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  help: { marginTop: 20, width: '100%', flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DC2626', borderRadius: 16, paddingVertical: 16 },
  helpText: { color: '#fff', fontWeight: '900', fontSize: 17 },
  later: { marginTop: 6, paddingVertical: 10, paddingHorizontal: 24 },
  laterText: { color: '#64748B', fontWeight: '700', fontSize: 14 },
});
