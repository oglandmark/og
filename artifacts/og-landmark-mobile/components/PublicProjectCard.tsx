import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { useColors } from '@/hooks/useColors';
import { formatPKR, type DeveloperProject } from '@/lib/developerStore';

export function PublicProjectCard({
  project,
  onPress,
}: {
  project: DeveloperProject;
  onPress: () => void;
}) {
  const colors = useColors();
  const location = [project.area, project.city || project.district]
    .filter(Boolean)
    .join(', ') || 'Location not provided';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View ${project.name}`}
      testID={`public-project-${project.id}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.marketplaceSurface,
          borderColor: colors.marketplaceBorder,
          shadowColor: colors.marketplaceNavy,
        },
      ]}
    >
      {project.coverImageUri ? (
        <Image source={{ uri: project.coverImageUri }} style={styles.image} resizeMode="cover" />
      ) : (
        <NavyGradientSurface style={[styles.imagePlaceholder, { backgroundColor: colors.marketplaceNavy }]}>
          <Feather name="layers" size={22} color={colors.marketplaceGold} />
        </NavyGradientSurface>
      )}

      <View style={styles.body}>
        <View style={styles.topline}>
          <View style={[styles.typeBadge, { backgroundColor: colors.marketplaceLightBlue }]}>
            <Text style={[styles.typeText, { color: colors.marketplaceBlue }]}>
              {project.type || 'Development'}
            </Text>
          </View>
          <Text style={[styles.status, { color: colors.marketplaceMuted }]} numberOfLines={1}>
            {project.developmentStatus || project.status}
          </Text>
        </View>

        <Text style={[styles.name, { color: colors.marketplaceNavy }]} numberOfLines={2}>
          {project.name}
        </Text>

        {project.tagline || project.shortDescription ? (
          <Text style={[styles.tagline, { color: colors.marketplaceMuted }]} numberOfLines={1}>
            {project.tagline || project.shortDescription}
          </Text>
        ) : null}

        <View style={styles.locationRow}>
          <Feather name="map-pin" size={11} color={colors.marketplaceBlue} />
          <Text style={[styles.location, { color: colors.marketplaceMuted }]} numberOfLines={1}>
            {location}
          </Text>
        </View>

        <View style={styles.priceRow}>
          <View style={styles.priceCopy}>
            <Text style={[styles.priceLabel, { color: colors.marketplaceMuted }]}>STARTING PRICE</Text>
            <Text style={[styles.price, { color: colors.marketplaceNavy }]}>
              {project.startingPrice > 0
                ? `PKR ${formatPKR(project.startingPrice)}`
                : 'Contact for price'}
            </Text>
          </View>
          <Feather name="arrow-up-right" size={16} color={colors.marketplaceBlue} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 16,
    overflow: 'hidden',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  image: { width: 112, minHeight: 154 },
  imagePlaceholder: {
    width: 112,
    minHeight: 154,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, minWidth: 0, padding: 13, gap: 5 },
  topline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  typeBadge: { alignSelf: 'flex-start', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 4, maxWidth: '72%' },
  typeText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.35 },
  status: { flexShrink: 1, fontFamily: 'Inter_600SemiBold', fontSize: 9, textAlign: 'right' },
  name: { fontFamily: 'Inter_700Bold', fontSize: 15, lineHeight: 19, marginTop: 2 },
  tagline: { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  location: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 10 },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 'auto',
  },
  priceCopy: { flex: 1, gap: 2 },
  priceLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.8 },
  price: { fontFamily: 'Inter_700Bold', fontSize: 12 },
});
