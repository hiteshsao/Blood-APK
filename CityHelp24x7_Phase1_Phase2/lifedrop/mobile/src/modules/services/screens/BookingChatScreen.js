import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  StyleSheet, View, Text, FlatList, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ScreenHeader from '../../../components/ScreenHeader';
import { chatApi, errorMessage } from '../api/servicesApi';
import { colors } from '../../../theme/colors';
import { fontFamilies } from '../../../theme/typography';
import { spacing } from '../../../theme/spacing';

const POLL_MS = 5000;

const timeOf = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

/**
 * Chat between the customer and the provider of one booking. Polls every 5 s while open.
 * Writing is allowed while the booking is ACCEPTED; after completion it is read-only.
 */
export const BookingChatScreen = ({ navigation, route }) => {
  const { id, title, readOnly } = route.params;
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const lastId = useRef(0);
  const listRef = useRef(null);

  const fetchNew = useCallback(async () => {
    try {
      const fresh = await chatApi.list(id, lastId.current);
      if (fresh.length) {
        lastId.current = fresh[fresh.length - 1].id;
        setMessages((m) => [...m, ...fresh.filter((f) => !m.some((x) => x.id === f.id))]);
      }
      setError('');
    } catch (e) {
      setError(errorMessage(e, 'Could not load messages'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchNew();
    const t = setInterval(fetchNew, POLL_MS);
    return () => clearInterval(t);
  }, [fetchNew]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const msg = await chatApi.send(id, body);
      setText('');
      lastId.current = Math.max(lastId.current, msg.id);
      setMessages((m) => (m.some((x) => x.id === msg.id) ? m : [...m, msg]));
    } catch (e) {
      setError(errorMessage(e, 'Message not sent'));
    } finally {
      setSending(false);
    }
  };

  const renderItem = ({ item }) => (
    <View style={[styles.bubbleRow, item.mine ? styles.right : styles.left]}>
      <View style={[styles.bubble, item.mine ? styles.mine : styles.theirs]}>
        <Text style={[styles.msg, item.mine && styles.msgMine]}>{item.text}</Text>
        <Text style={[styles.time, item.mine && styles.timeMine]}>{timeOf(item.createdAt)}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScreenHeader title={title || 'Chat'} subtitle="Booking chat" showBack onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}>
        {loading ? (
          <ActivityIndicator style={{ marginTop: spacing.xxxl }} color={colors.brand.main} />
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => String(m.id)}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="chatbubbles-outline" size={36} color={colors.lightMuted} />
                <Text style={styles.emptyText}>
                  Say hello! Share timing, landmark or job details here. Keep payments and personal details safe.
                </Text>
              </View>
            }
          />
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {readOnly ? (
          <Text style={styles.readOnly}>This job is completed. The chat is read-only.</Text>
        ) : (
          <View style={styles.composer}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Type a message"
              placeholderTextColor={colors.lightMuted}
              style={styles.input}
              multiline
              maxLength={1000}
            />
            <TouchableOpacity
              onPress={send}
              disabled={!text.trim() || sending}
              style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.5 }]}
              activeOpacity={0.8}
              accessibilityLabel="Send message"
            >
              {sending ? <ActivityIndicator color="#FFF" size="small" /> : <Ionicons name="send" size={18} color="#FFF" />}
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  flex: { flex: 1 },
  list: { padding: spacing.lg, flexGrow: 1 },
  bubbleRow: { flexDirection: 'row', marginBottom: spacing.sm },
  left: { justifyContent: 'flex-start' },
  right: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '80%', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9 },
  mine: { backgroundColor: colors.brand.main, borderBottomRightRadius: 4 },
  theirs: { backgroundColor: '#FFFFFF', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.border },
  msg: { fontFamily: fontFamilies.medium, fontSize: 15, color: colors.ink },
  msgMine: { color: '#FFFFFF' },
  time: { fontFamily: fontFamilies.medium, fontSize: 10, color: colors.lightMuted, marginTop: 3, alignSelf: 'flex-end' },
  timeMine: { color: 'rgba(255,255,255,0.8)' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  emptyText: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.muted, textAlign: 'center', marginTop: spacing.sm },
  error: { fontFamily: fontFamilies.medium, fontSize: 12, color: colors.danger, textAlign: 'center', paddingBottom: 4 },
  readOnly: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.muted, textAlign: 'center', padding: spacing.lg },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: spacing.md,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    backgroundColor: colors.pageBg,
    borderRadius: 21,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    fontFamily: fontFamilies.medium,
    fontSize: 15,
    color: colors.ink,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.brand.main,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },
});

export default BookingChatScreen;
