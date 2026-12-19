import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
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
import { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import { useLanguage } from '@/context/LanguageContext';
import { markOnboardingComplete } from '@/lib/onboarding';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';

const slides = [
  {
    key: 'homes',
    image: require('@/assets/images/onboarding/home.jpg'),
    eyebrow: { en: 'FIND A PLACE TO CALL YOURS', ur: 'اپنا گھر تلاش کریں' },
    title: { en: 'Find a home that feels right.', ur: 'اپنے لیے درست گھر تلاش کریں۔' },
    description: {
      en: 'Explore considered homes and plots across Pakistan, with the details to make your next move with confidence.',
      ur: 'پاکستان بھر میں منتخب گھر اور پلاٹس دیکھیں، اور اعتماد کے ساتھ اگلا قدم اٹھانے کے لیے ضروری معلومات پائیں۔',
    },
    note: { en: 'HOMES  /  PLOTS  /  NEW BEGINNINGS', ur: 'گھر  /  پلاٹس  /  نئی شروعات' },
    icon: 'home' as const,
  },
  {
    key: 'community',
    image: require('@/assets/images/onboarding/community.jpg'),
    eyebrow: { en: 'A BETTER WAY TO BELONG', ur: 'اپنی کمیونٹی دریافت کریں' },
    title: { en: 'Explore communities built for living.', ur: 'رہنے کے لیے بنی کمیونٹیز دریافت کریں۔' },
    description: {
      en: 'Get to know neighbourhoods, development projects and the places shaping Pakistan’s next chapter.',
      ur: 'پاکستان کے مستقبل کی تشکیل کرنے والے محلوں، ترقیاتی منصوبوں اور نئی جگہوں کو جانیں۔',
    },
    note: { en: 'COMMUNITIES  /  PROJECTS  /  LIFESTYLE', ur: 'کمیونٹیز  /  منصوبے  /  طرزِ زندگی' },
    icon: 'map-pin' as const,
  },
  {
    key: 'commercial',
    image: require('@/assets/images/onboarding/commercial.jpg'),
    eyebrow: { en: 'MAKE YOUR NEXT MOVE', ur: 'اگلا قدم آگے بڑھائیں' },
    title: { en: 'Room for business to grow.', ur: 'کاروبار کی ترقی کے لیے جگہ۔' },
    description: {
      en: 'Discover commercial spaces and investment opportunities that fit the way you plan ahead.',
      ur: 'اپنی مستقبل کی منصوبہ بندی کے مطابق تجارتی جگہیں اور سرمایہ کاری کے مواقع دریافت کریں۔',
    },
    note: { en: 'OFFICES  /  RETAIL  /  INVESTMENT', ur: 'دفاتر  /  دکانیں  /  سرمایہ کاری' },
    icon: 'briefcase' as const,
  },
] as const;

export default function OnboardingScreen() {
  const colors = useColors();
  const { lang, isRTL } = useLanguage();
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
  const pageHeight = Math.max(1, height - topInset - bottomInset);
  const heroHeight = Math.min(Math.max(Math.round(pageHeight * 0.59), 240), 510);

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
  const actionLabel = isCompleting
    ? (isUrdu ? 'تیاری ہو رہی ہے…' : 'Getting things ready…')
    : activeIndex === slides.length - 1
      ? (isUrdu ? 'او جی لینڈمارک دیکھیں' : 'Explore OG Landmark')
      : (isUrdu ? 'اگلا' : 'Continue');

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: topInset, paddingBottom: bottomInset }]}>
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
        {slides.map((slide, index) => (
          <View key={slide.key} style={{ width: pageWidth, height: pageHeight }}>
            <View style={[styles.hero, { height: heroHeight, backgroundColor: colors.splashNavy }]}>
              <Image
                source={slide.image}
                contentFit="cover"
                transition={240}
                style={StyleSheet.absoluteFill}
                accessibilityLabel={slide.key}
              />
              <LinearGradient
                colors={[`${colors.splashNavy}73`, `${colors.splashNavy}05`, `${colors.splashNavy}B8`]}
                locations={[0, 0.42, 1]}
                style={StyleSheet.absoluteFill}
              />
              <View style={[styles.heroHeader, { paddingTop: 14 }]}>
                <BrandMark inverse compact animateOnWeb />
                <NavyGradientPressable
                  accessibilityRole="button"
                  accessibilityLabel={skipLabel}
                  testID="onboarding-skip"
                  disabled={isCompleting}
                  onPress={() => void completeOnboarding()}
                  style={({ pressed }) => [
                    styles.skipButton,
                    glassControlStyle(colors, 'action'),
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.skipText, { color: colors.splashWhite }, isUrdu && styles.urduText]}>{skipLabel}</Text>
                  <Feather name={isUrdu ? 'arrow-left' : 'arrow-right'} size={14} color={colors.splashWhite} />
                </NavyGradientPressable>
              </View>
              <View style={[styles.imageCaption, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                <NavyGradientSurface
                  style={[styles.imageKicker, { borderColor: colors.actionGlassBorder, backgroundColor: colors.actionGlass }]}
                >
                  <View style={[styles.kickerMark, { backgroundColor: colors.splashWhite }]} />
                  <Text style={[styles.imageKickerText, { color: colors.splashWhite }, isUrdu && styles.urduText]}>
                    {slide.eyebrow[isUrdu ? 'ur' : 'en']}
                  </Text>
                </NavyGradientSurface>
                <Text style={[styles.imageCount, { color: colors.splashWhite }]}>
                  {String(index + 1).padStart(2, '0')} <Text style={styles.countDivider}>/ 03</Text>
                </Text>
              </View>
            </View>

            <View style={styles.content}>
              <ScrollView
                style={styles.copyScroll}
                contentContainerStyle={styles.copyContent}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled
              >
                <Text
                  style={[
                    styles.title,
                    {
                      color: colors.foreground,
                      textAlign: isRTL ? 'right' : 'left',
                      fontSize: Math.min(31, Math.max(24, Math.round(pageHeight * 0.041))),
                    },
                    isUrdu && styles.urduText,
                  ]}
                >
                  {slide.title[isUrdu ? 'ur' : 'en']}
                </Text>
                <Text
                  style={[styles.description, { color: colors.mutedForeground, textAlign: isRTL ? 'right' : 'left' }, isUrdu && styles.urduText]}
                >
                  {slide.description[isUrdu ? 'ur' : 'en']}
                </Text>
                <View style={[styles.noteRow, { borderTopColor: colors.border, flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Feather name={slide.icon} size={15} color={colors.action} />
                  <Text style={[styles.noteText, { color: colors.action, textAlign: isRTL ? 'right' : 'left' }, isUrdu && styles.urduText]}>
                    {slide.note[isUrdu ? 'ur' : 'en']}
                  </Text>
                </View>
              </ScrollView>

              <View style={[styles.bottomRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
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
                        { backgroundColor: dotIndex === activeIndex ? colors.action : colors.border },
                        dotIndex === activeIndex && styles.progressDotActive,
                      ]}
                    />
                  ))}
                </View>
                <NavyGradientPressable
                  accessibilityRole="button"
                  accessibilityLabel={actionLabel}
                  testID="onboarding-continue"
                  disabled={isCompleting}
                  onPress={advance}
                  style={({ pressed }) => [
                    styles.continueButton,
                    { ...glassControlStyle(colors, 'action'), shadowColor: colors.shadow },
                    pressed && styles.pressed,
                    isCompleting && styles.disabled,
                  ]}
                >
                  <Text style={[styles.continueText, { color: colors.splashWhite }, isUrdu && styles.urduText]}>{actionLabel}</Text>
                  <Feather name={isUrdu ? 'arrow-left' : 'arrow-right'} size={17} color={colors.splashWhite} />
                </NavyGradientPressable>
              </View>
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
  hero: {
    position: 'relative',
    overflow: 'hidden',
  },
  heroHeader: {
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skipButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
  },
  skipText: { fontSize: 12, fontWeight: '700' },
  imageCaption: {
    position: 'absolute',
    left: 22,
    right: 22,
    bottom: 18,
    gap: 10,
  },
  imageKicker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  kickerMark: { width: 6, height: 6, borderRadius: 3 },
  imageKickerText: { fontSize: 10, fontWeight: '700', letterSpacing: 1.05 },
  imageCount: { fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  countDivider: { opacity: 0.65 },
  content: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 25,
    paddingTop: 18,
    paddingBottom: 9,
    backgroundColor: 'transparent',
  },
  copyScroll: { flex: 1, minHeight: 0 },
  copyContent: { flexGrow: 1, justifyContent: 'center', paddingBottom: 6 },
  title: {
    fontFamily: 'PlayfairDisplay_600SemiBold',
    lineHeight: 1.23 * 28,
    letterSpacing: -0.45,
    marginBottom: 8,
    width: '100%',
    flexShrink: 1,
  },
  description: { fontSize: 14, lineHeight: 21, maxWidth: 420, width: '100%', flexShrink: 1 },
  noteRow: {
    alignItems: 'center',
    gap: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 13,
    paddingTop: 11,
    width: '100%',
  },
  noteText: { flex: 1, flexShrink: 1, fontSize: 10, fontWeight: '700', letterSpacing: 0.75 },
  bottomRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
  },
  progressDots: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  progressDot: { width: 7, height: 7, borderRadius: 4 },
  progressDotActive: { width: 23, borderRadius: 5 },
  continueButton: {
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 4,
  },
  continueText: { fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.65 },
  urduText: { fontFamily: 'Inter_500Medium' },
});
