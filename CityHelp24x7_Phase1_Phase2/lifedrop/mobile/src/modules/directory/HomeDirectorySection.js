import React, { useCallback, useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import SectionHeader from '../../components/SectionHeader';
import FadeInUp from '../../components/FadeInUp';
import { directoryApi, SECTION_ICON } from './directoryApi';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';
import { spacing, radii } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';

const brand = colors.brand;
const MAX_TILES = 7; // + "All" = two rows of four

/** Home: Raigarh City Directory teaser (search + most popular categories). */
export const HomeDirectorySection = ({ navigation }) => {
  const [cats, setCats] = useState([]);
  const [q, setQ] = useState('');

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      directoryApi
        .categories()
        .then((list) => alive && setCats([...list].sort((a, b) => b.count - a.count)))
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, [])
  );

  const total = cats.reduce((s, c) => s + (c.count || 0), 0);
  const open = (params) => navigation.navigate('Directory', params);

  if (!cats.length) return null;

  return (
    <FadeInUp delay={120} style={styles.wrap}>
      <SectionHeader title="Raigarh City Directory" actionLabel="See all" onActionPress={() => open({})} />
      <Text style={styles.sub}>{total} local businesses and professionals, one tap to call</Text>

      <TouchableOpacity activeOpacity={0.9} onPress={() => open({ q })} style={styles.search}>
        <Ionicons name="search" size={18} color={colors.lightMuted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          onSubmitEditing={() => open({ q })}
          placeholder="Search plumber, school, CA, hospital..."
          placeholderTextColor={colors.lightMuted}
          style={styles.input}
          returnKeyType="search"
        />
      </TouchableOpacity>

      <View style={styles.grid}>
        {cats.slice(0, MAX_TILES).map((c) => (
          <TouchableOpacity key={c.id} style={styles.tile} activeOpacity={0.8} onPress={() => open({ categoryId: c.id, title: c.name })}>
            <View style={styles.iconBox}>
              <Ionicons name={SECTION_ICON[c.section] || 'storefront'} size={20} color={brand.main} />
            </View>
            <Text style={styles.tileText} numberOfLines={2}>{c.name}</Text>
            <Text style={styles.count}>{c.count}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={styles.tile} activeOpacity={0.8} onPress={() => open({})}>
          <View style={[styles.iconBox, { backgroundColor: brand.main }]}>
            <Ionicons name="grid" size={20} color="#FFFFFF" />
          </View>
          <Text style={styles.tileText}>All {cats.length}</Text>
          <Text style={styles.count}>categories</Text>
        </TouchableOpacity>
      </View>
    </FadeInUp>
  );
};

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.xl },
  sub: { fontFamily: fontFamilies.medium, fontSize: 13, color: colors.muted, marginTop: -4, marginBottom: spacing.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: brand.border,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  input: { flex: 1, paddingVertical: 11, marginLeft: 8, fontFamily: fontFamilies.medium, fontSize: 14, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: {
    width: '23.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: spacing.md,
    paddingHorizontal: 4,
    alignItems: 'center',
    marginBottom: spacing.sm,
    ...shadows.cardSoft,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: brand.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: { fontFamily: fontFamilies.semiBold, fontSize: 11, color: colors.ink, textAlign: 'center', marginTop: 6, minHeight: 28 },
  count: { fontFamily: fontFamilies.medium, fontSize: 10, color: colors.lightMuted },
});

export default HomeDirectorySection;
