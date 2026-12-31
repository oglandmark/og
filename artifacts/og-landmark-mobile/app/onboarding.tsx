import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { NavigationBar } from 'expo-navigation-bar';
import { useRouter } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import {
  Alert,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { BrandMark } from '@/components/BrandMark';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { useColors } from '@/hooks/useColors';
import { useLanguage } from '@/context/LanguageContext';
import { markOnboardingComplete } from '@/lib/onboarding';

const slides = [
  {
    key: 'homes',
    image: require('@/assets/images/onboarding/home-pdf.png'),
    statusIcon: 'check' as const,
    headline: { en: ['Welcome to Your', 'Perfect Home'], ur: ['اپنے', 'بہترین گھر'] },
    description: {
      en: 'Villas, houses and apartments you will love, all verified.',
      ur: 'خوبصورت ولاز، گھر اور اپارٹمنٹس — سب تصدیق شدہ۔',
    },
    descriptionLines: {
      en: ['Villas, houses and apartments you will', 'love, all verified.'],
    },
    status: { en: 'Verified homes', ur: 'تصدیق شدہ گھر' },
    category: { en: 'Houses · Villas · Flats', ur: 'گھر · ولاز · فلیٹس' },
    action: { en: 'Start Your Visit', ur: 'اپنا سفر شروع کریں' },
  },
  {
    key: 'commercial',
    image: require('@/assets/images/onboarding/commercial-pdf.png'),
    statusIcon: 'briefcase' as const,
    headline: { en: ['Grow with Your', 'Perfect Space'], ur: ['اپنے کاروبار کو دیں', 'بہترین جگہ'] },
    description: {
      en: 'Shops, offices and plazas in prime business locations.',
      ur: 'بہترین کاروباری مقامات پر دکانیں، دفاتر اور پلازے۔',
    },
    descriptionLines: {
      en: ['Shops, offices and plazas in prime', 'business locations.'],
    },
    status: { en: 'Prime locations', ur: 'بہترین مقامات' },
    category: { en: 'Shops · Offices · Plazas', ur: 'دکانیں · دفاتر · پلازے' },
    action: { en: 'Next', ur: 'اگلا' },
  },
  {
    key: 'agriculture',
    image: require('@/assets/images/onboarding/agriculture-pdf.png'),
    statusIcon: 'check' as const,
    headline: { en: ['Invest in Your', 'Perfect Land'], ur: ['سرمایہ کاری کریں', 'بہترین زمین میں'] },
    description: {
      en: 'Farmland and plots with clear papers, ready to grow.',
      ur: 'صاف کاغذات کے ساتھ زرعی زمین اور پلاٹس، ترقی کے لیے تیار۔',
    },
    descriptionLines: {
      en: ['Farmland and plots with clear papers,', 'ready to grow.'],
    },
    status: { en: 'Clear ownership', ur: 'واضح ملکیت' },
    category: { en: 'Farmland · Plots · Orchards', ur: 'زرعی زمین · پلاٹس · باغات' },
    action: { en: 'Get Started', ur: 'شروع کریں' },
  },
] as const;

export default function OnboardingScreen() {
  const colors = useColors();
  const { lang } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [pageWidth, setPageWidth] = useState(width);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isCompleting, setIsCompleting] = useState(false);
  const isUrdu = lang === 'ur';
  const topInset = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset = Platform.OS === 'web' ? Math.max(insets.bottom, 34) : insets.bottom;
  const pageHeight = Math.max(1, height - topInset);
  const contentHeight = Math.max(1, height - topInset - bottomInset);
  const compact = contentHeight < 690;

  const completeOnboarding = useCallback(async () => {
    if (isCompleting) return;
    setIsCompleting(true);
    try {
      await markOnboardingComplete();
      router.replace('/(tabs)');
    } catch {
      setIsCompleting(false);
      Alert.alert(
        isUrdu ? 'محفوظ نہیں ہو سکا' : 'Could not save',
        isUrdu ? 'براہِ کرم دوبارہ کوشش کریں۔' : 'Please try again to finish setting up the app.',
      );
    }
  }, [isCompleting, isUrdu, router]);

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const viewportWidth = event.nativeEvent.layoutMeasurement.width || pageWidth;
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / viewportWidth);
    setActiveIndex(Math.max(0, Math.min(slides.length - 1, nextIndex)));
  };

  const goToSlide = (index: number) => {
    scrollRef.current?.scrollTo({ x: index * pageWidth, animated: true });
    setActiveIndex(index);
  };

  const advance = () => {
    if (activeIndex < slides.length - 1) goToSlide(activeIndex + 1);
    else void completeOnboarding();
  };

  const skipLabel = isUrdu ? 'چھوڑیں' : 'Skip';

  return (
    <View style={[styles.root, { backgroundColor: colors.marketplaceLightBlue, paddingTop: topInset }]}>
      {Platform.OS === 'android' && <NavigationBar style="dark" />}
      <ScrollView
        ref={scrollRef}
        {...(Platform.OS === 'web' ? ({ dir: 'ltr' } as any) : {})}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onScrollEnd}
        style={styles.pager}
        accessibilityLabel={isUrdu ? 'تعارفی صفحات' : 'Introduction screens'}
        onLayout={(event) => {
          const measuredWidth = event.nativeEvent.layout.width;
          if (measuredWidth > 0 && Math.abs(measuredWidth - pageWidth) > 0.5) setPageWidth(measuredWidth);
        }}
      >
        {slides.map((slide) => (
          <View key={slide.key} style={[styles.page, { width: pageWidth, height: pageHeight }]}>
            <LinearGradient
              colors={[
                colors.marketplaceLightBlue,
                colors.marketplaceSurface,
                colors.authHeroTop,
                colors.authHeroLower,
                colors.authHeroBottom,
              ]}
              locations={[0, 0.37, 0.53, 0.72, 1]}
              style={StyleSheet.absoluteFill}
            />
            <Image
              source={slide.image}
              contentFit="contain"
              transition={150}
              style={[styles.artwork, { height: pageHeight * (compact ? 0.72 : 0.78) }]}
              accessibilityLabel={`${slide.key} onboarding artwork`}
            />
            <View style={styles.header}>
              <View style={styles.headerSpacer} />
              <View style={styles.brand}>
                <BrandMark compact showName={false} focused={false} markSize={34} />
                <Text style={[styles.brandWordmark, { color: colors.marketplaceNavy }]}>OG LANDMARK</Text>
              </View>
              <NavyGradientPressable
                accessibilityRole="button"
                accessibilityLabel={skipLabel}
                testID="onboarding-skip"
                disabled={isCompleting}
                onPress={() => void completeOnboarding()}
                style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}
              >
                <Text style={[styles.skipText, { color: colors.marketplaceNavy }, isUrdu && styles.urduText]}>{skipLabel}</Text>
              </NavyGradientPressable>
            </View>

            <View
              style={[
                styles.statusPill,
                { top: pageHeight * (compact ? 0.10 : 0.11), backgroundColor: colors.marketplaceSurface, shadowColor: colors.shadow },
              ]}
            >
              <Feather name={slide.statusIcon} size={14} color={colors.marketplaceNavy} />
              <Text style={[styles.pillText, { color: colors.marketplaceNavy }, isUrdu && styles.urduText]}>
                {slide.status[isUrdu ? 'ur' : 'en']}
              </Text>
            </View>
            <View
              style={[
                styles.categoryPill,
                { top: pageHeight * (compact ? 0.46 : 0.47), backgroundColor: colors.marketplaceSurface, shadowColor: colors.shadow },
              ]}
            >
              <Text style={[styles.pillText, { color: colors.marketplaceNavy }, isUrdu && styles.urduText]}>
                {slide.category[isUrdu ? 'ur' : 'en']}
              </Text>
            </View>

            <View style={[styles.copy, { bottom: pageHeight * (compact ? 0.18 : 0.19) }]}>
              <Text style={[styles.headline, { fontSize: compact ? 28 : 30, lineHeight: compact ? 38 : 42, color: colors.splashWhite }, isUrdu && styles.urduText]}>
                <Text style={styles.headlineLight}>{slide.headline[isUrdu ? 'ur' : 'en'][0]}{'\n'}</Text>
                <Text style={[styles.headlineBold, { fontSize: compact ? 34 : 38 }]}>{slide.headline[isUrdu ? 'ur' : 'en'][1]}</Text>
              </Text>
              <Text style={[styles.description, { color: colors.splashWhite }, isUrdu && styles.urduText]}>
                {isUrdu ? slide.description.ur : slide.descriptionLines.en.join('\n')}
              </Text>
            </View>

            <View style={[styles.footer, { bottom: bottomInset + 14 }]}>
              <View style={styles.progressDots}>
                {slides.map((dot, dotIndex) => (
                  <NavyGradientPressable
                    key={dot.key}
                    accessibilityRole="button"
                    accessibilityLabel={`${dotIndex + 1} / ${slides.length}`}
                    testID={`onboarding-progress-${dotIndex + 1}`}
                    onPress={() => goToSlide(dotIndex)}
                    style={[
                      styles.progressDot,
                      {
                        backgroundColor: dotIndex === activeIndex ? colors.action : colors.splashWhite,
                        opacity: dotIndex === activeIndex ? 1 : 0.55,
                      },
                      dotIndex === activeIndex && styles.progressDotActive,
                    ]}
                  />
                ))}
              </View>
              <NavyGradientPressable
                accessibilityRole="button"
                accessibilityLabel={isCompleting
                  ? (isUrdu ? 'تیاری ہو رہی ہے…' : 'Getting things ready…')
                  : slide.action[isUrdu ? 'ur' : 'en']}
                testID="onboarding-continue"
                disabled={isCompleting}
                onPress={advance}
                style={({ pressed }) => [
                  styles.continueButton,
                  { backgroundColor: colors.marketplaceSurface, shadowColor: colors.shadow },
                  pressed && styles.pressed,
                  isCompleting && styles.disabled,
                ]}
              >
                  <Text style={[styles.continueText, { color: colors.marketplaceNavy }, isUrdu && styles.urduText]}>
                    {isCompleting ? (isUrdu ? 'تیاری ہو رہی ہے…' : 'Getting things ready…') : slide.action[isUrdu ? 'ur' : 'en']}
                  </Text>
                </NavyGradientPressable>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pager: { flex: 1 },
  page: { position: 'relative', overflow: 'hidden' },
  artwork: {
    position: 'absolute',
    // The artwork PNGs include transparent side margins; scale the full image so the visible art reaches both screen edges.
    width: '170%',
    left: '-35%',
    top: '-1.5%',
  },
  header: {
    height: 47,
    marginTop: 3,
    paddingHorizontal: 21,
    alignItems: 'center',
    justifyContent: 'space-between',
    flexDirection: 'row',
    zIndex: 2,
  },
  headerSpacer: { width: 44 },
  brand: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  brandWordmark: {
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: 0.35,
  },
  skipButton: {
    minWidth: 44,
    minHeight: 36,
    flexDirection: 'row',
    gap: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  skipText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  statusPill: {
    position: 'absolute',
    left: 26,
    paddingHorizontal: 14,
    minHeight: 42,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    borderRadius: 999,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  categoryPill: {
    position: 'absolute',
    right: 20,
    paddingHorizontal: 14,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  pillText: { fontFamily: 'Inter_600SemiBold', fontSize: 13, lineHeight: 17 },
  copy: {
    position: 'absolute',
    left: 27,
    right: 27,
    alignItems: 'center',
  },
  headline: {
    textAlign: 'center',
    lineHeight: 1.16 * 27,
    letterSpacing: -0.35,
    width: '100%',
  },
  headlineLight: { fontFamily: 'Inter_400Regular' },
  headlineBold: { fontFamily: 'Inter_700Bold' },
  description: {
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    fontSize: 14,
    opacity: 0.91,
    lineHeight: 19,
    maxWidth: 290,
    marginTop: 7,
  },
  footer: {
    position: 'absolute',
    left: 27,
    right: 27,
    alignItems: 'center',
  },
  progressDots: { height: 18, flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 },
  progressDot: { width: 5, height: 5, borderRadius: 3 },
  progressDotActive: { width: 16, height: 5, borderRadius: 4 },
  continueButton: {
    width: '100%',
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 9,
    elevation: 4,
  },
  continueText: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.65 },
  urduText: { fontFamily: 'Inter_500Medium' },
});
