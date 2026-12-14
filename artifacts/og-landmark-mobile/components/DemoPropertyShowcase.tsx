import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { PropertyDemoBadge } from '@/components/PropertyDemoBadge';
import { useColors } from '@/hooks/useColors';

const DEMO_EXAMPLES = [
  {
    id: 'houses',
    category: 'Houses',
    title: 'Contemporary 5 Marla home',
    location: 'Illustrative location · Okara',
    size: '5 Marla',
    price: 'PKR 82 Lac',
    image: require('@/assets/images/demo-house-generated.jpg'),
  },
  {
    id: 'apartments',
    category: 'Apartments',
    title: 'Bright two-bedroom apartment',
    location: 'Illustrative location · Lahore',
    size: '2 Beds · 1,050 sq ft',
    price: 'PKR 1.25 Cr',
    image: require('@/assets/images/demo-apartment-generated.jpg'),
  },
  {
    id: 'plots',
    category: 'Plots & Land',
    title: '10 Marla residential plot',
    location: 'Illustrative location · Okara',
    size: '10 Marla',
    price: 'PKR 34 Lac',
    image: require('@/assets/images/demo-plot-generated.jpg'),
  },
  {
    id: 'commercial',
    category: 'Commercial',
    title: 'Street-front retail unit',
    location: 'Illustrative location · Okara',
    size: '4 Marla',
    price: 'PKR 1.10 Cr',
    image: require('@/assets/images/demo-commercial-generated.jpg'),
  },
  {
    id: 'agriculture',
    category: 'Agriculture Land',
    title: 'Irrigated 12-acre farmland',
    location: 'Illustrative location · Punjab',
    size: '12 Acres',
    price: 'PKR 4.8 Cr',
    image: require('@/assets/images/demo-agriculture-generated.jpg'),
  },
  {
    id: 'farmhouses',
    category: 'Farmhouses',
    title: 'Garden farmhouse retreat',
    location: 'Illustrative location · Okara',
    size: '1 Kanal',
    price: 'PKR 3.6 Cr',
    image: require('@/assets/images/demo-farmhouse-generated.jpg'),
  },
  {
    id: 'industrial',
    category: 'Industrial',
    title: 'Modern warehouse unit',
    location: 'Illustrative industrial area · Okara',
    size: '8,000 sq ft',
    price: 'PKR 5.9 Cr',
    image: require('@/assets/images/demo-industrial-generated.jpg'),
  },
  {
    id: 'projects',
    category: 'Projects',
    title: 'Residential community preview',
    location: 'Illustrative location · Okara',
    size: 'Project preview',
    price: 'From PKR 45 Lac',
    image: require('@/assets/images/demo-project-generated.jpg'),
  },
] as const;

type DemoShowcasePlacement = 'home' | 'explore';
type DemoShowcaseLayout = 'horizontal' | 'vertical';

const PLACEMENT_COPY: Record<DemoShowcasePlacement, { title: string; count: string }> = {
  home: { title: 'Sample property categories', count: '8' },
  explore: { title: 'Demo property categories', count: '8' },
};

export function DemoPropertyShowcase({
  placement = 'home',
  layout,
}: {
  placement?: DemoShowcasePlacement;
  layout?: DemoShowcaseLayout;
}) {
  const colors = useColors();
  const cardLayout = layout ?? (placement === 'explore' ? 'vertical' : 'horizontal');
  const copy = PLACEMENT_COPY[placement];
  const cards = DEMO_EXAMPLES.map((example) => (
    <View
      key={example.id}
      testID={`demo-property-${example.id}`}
      accessibilityLabel={`${example.category}: ${example.title}. Illustrative price ${example.price}. Demo only, not for sale.`}
      style={[
        styles.card,
        cardLayout === 'vertical' && styles.verticalCard,
        {
          backgroundColor: colors.glassCard,
          borderColor: colors.glassBorder,
          shadowColor: colors.shadow,
        },
      ]}
    >
      <View style={styles.imageWrap}>
        <ExpoImage source={example.image} style={styles.image} contentFit="cover" cachePolicy="memory-disk" />
        <LinearGradient
          pointerEvents="none"
          colors={['transparent', colors.actionDeep + 'B8']}
          style={StyleSheet.absoluteFill}
        />
        <PropertyDemoBadge style={styles.demoBadge} />
        <View style={[styles.categoryBadge, { backgroundColor: colors.actionGlassStrong, borderColor: colors.actionGlassBorder }]}>
          <Text style={[styles.categoryText, { color: colors.actionForeground }]}>{example.category}</Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <Text style={[styles.priceLabel, { color: colors.primary }]}>ILLUSTRATIVE PRICE</Text>
        <Text style={[styles.price, { color: colors.foreground }]}>{example.price}</Text>
        <Text numberOfLines={2} style={[styles.cardTitle, { color: colors.foreground }]}>{example.title}</Text>
        <View style={styles.locationRow}>
          <Feather name="map-pin" size={12} color={colors.mutedForeground} />
          <Text numberOfLines={1} style={[styles.location, { color: colors.mutedForeground }]}>{example.location}</Text>
        </View>
        <View style={[styles.footer, { borderTopColor: colors.glassBorder }]}>
          <Feather name="eye-off" size={12} color={colors.mutedForeground} />
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>Preview only · Not for sale</Text>
        </View>
      </View>
    </View>
  ));

  return (
    <View style={[styles.section, cardLayout === 'vertical' && styles.verticalSection]} testID={`demo-property-showcase-${placement}`}>
      <View style={[styles.heading, cardLayout === 'vertical' && styles.verticalHeading]}>
        <View style={styles.headingCopy}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>DEMO PREVIEW · FICTIONAL</Text>
          <Text style={[styles.title, { color: colors.foreground }]}>{copy.title}</Text>
        </View>
        <View style={[styles.countBadge, { backgroundColor: colors.selectionBackground }]}>
          <Text style={[styles.countText, { color: colors.selectionForeground }]}>{copy.count}</Text>
        </View>
      </View>

      <View style={[
        styles.disclaimer,
        cardLayout === 'vertical' && styles.verticalDisclaimer,
        { backgroundColor: colors.surfaceTint, borderColor: colors.glassBorder },
      ]}>
        <Feather name="info" size={15} color={colors.action} />
        <Text style={[styles.disclaimerText, { color: colors.mutedForeground }]}>
          Fictional examples only. Prices, locations and availability are not real.
        </Text>
      </View>

      {cardLayout === 'vertical' ? (
        <View style={styles.verticalCards} accessibilityLabel="Demo property examples by category">
          {cards}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cards}
          accessibilityLabel="Demo property examples by category"
        >
          {cards}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 34,
  },
  verticalSection: {
    marginTop: 24,
  },
  heading: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  verticalHeading: {
    paddingHorizontal: 0,
  },
  headingCopy: {
    flex: 1,
    paddingRight: 12,
  },
  eyebrow: {
    fontFamily: 'Inter_700Bold',
    fontSize: 9,
    letterSpacing: 1.7,
    marginBottom: 5,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 21,
  },
  countBadge: {
    minWidth: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
  },
  disclaimer: {
    marginHorizontal: 18,
    marginBottom: 14,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  verticalDisclaimer: {
    marginHorizontal: 0,
  },
  disclaimerText: {
    flex: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  cards: {
    paddingHorizontal: 18,
    paddingBottom: 4,
  },
  verticalCards: {
    gap: 14,
    paddingBottom: 4,
  },
  card: {
    width: 264,
    marginRight: 14,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  verticalCard: {
    width: '100%',
    marginRight: 0,
  },
  imageWrap: {
    height: 156,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
    backgroundColor: '#DCEEFF',
  },
  demoBadge: {
    position: 'absolute',
    top: 11,
    left: 11,
  },
  categoryBadge: {
    position: 'absolute',
    left: 12,
    bottom: 11,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  categoryText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 9,
  },
  cardBody: {
    padding: 14,
  },
  priceLabel: {
    fontFamily: 'Inter_700Bold',
    fontSize: 8,
    letterSpacing: 1.1,
  },
  price: {
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
    marginTop: 3,
    marginBottom: 7,
  },
  cardTitle: {
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 15,
    lineHeight: 20,
    minHeight: 40,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  location: {
    flex: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
  },
  footer: {
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 9,
  },
});
