import { Image } from 'expo-image';
import { VideoView, useVideoPlayer } from 'expo-video';
import { setAudioModeAsync } from 'expo-audio';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AccessibilityInfo,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import type { ImageSourcePropType } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { toExpoImageSource } from '@/lib/expoImageSource';
import {
  getHomeBannerAutoplayMode,
  HOME_BANNER_IMAGE_AUTOPLAY_MS,
  HOME_BANNER_VIDEO_MUTED,
  HOME_BANNER_VIDEO_PLAYBACK_RATE,
  shouldShowHomeBannerCopy,
} from '@/lib/homeBannerPlayback';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { WaveEdgeMask } from '@/components/WaveEdgeMask';

export type HomeCategoryBannerSlide = {
  id: string | number;
  category: 'homes' | 'commercial' | 'agriculture' | 'plots' | 'projects';
  image?: ImageSourcePropType;
  videoUrl?: string;
  eyebrow: string;
  title: string;
  subtitle: string;
};

type HomeCategoryBannerCarouselProps = {
  slides: HomeCategoryBannerSlide[];
  isVisible: boolean;
};

function BannerVideo({
  uri,
  poster,
  loop,
  shouldAdvance,
  onFinished,
  loadingBackgroundColor,
  loadingIndicatorColor,
}: {
  uri: string;
  poster?: ImageSourcePropType;
  loop: boolean;
  shouldAdvance: boolean;
  onFinished: () => void;
  loadingBackgroundColor: string;
  loadingIndicatorColor: string;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasError, setHasError] = useState(false);
  const player = useVideoPlayer({ uri, useCaching: true }, (videoPlayer) => {
    videoPlayer.loop = loop;
    videoPlayer.muted = HOME_BANNER_VIDEO_MUTED;
    videoPlayer.volume = 1;
    videoPlayer.playbackRate = HOME_BANNER_VIDEO_PLAYBACK_RATE;
  });

  useEffect(() => {
    let cancelled = false;
    void setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: false,
      shouldPlayInBackground: false,
    })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) player.play();
      });

    return () => {
      cancelled = true;
      // useVideoPlayer releases its native shared object on unmount. Calling
      // pause here can race that release and throw from the native module.
    };
  }, [player]);

  useEffect(() => {
    player.loop = loop;
  }, [loop, player]);

  useEffect(() => {
    setIsPlaying(player.playing);
    setHasError(player.status === 'error');
    const statusSubscription = player.addListener('statusChange', ({ status }) => {
      const failed = status === 'error';
      setHasError(failed);
      if (failed && shouldAdvance) onFinished();
    });
    const playingSubscription = player.addListener('playingChange', ({ isPlaying: playing }) => {
      setIsPlaying(playing);
    });
    const completionSubscription = shouldAdvance
      ? player.addListener('playToEnd', onFinished)
      : null;
    return () => {
      completionSubscription?.remove();
      statusSubscription.remove();
      playingSubscription.remove();
    };
  }, [onFinished, player, shouldAdvance]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        surfaceType="textureView"
      />
      {!isPlaying ? (
        <>
          {poster ? (
            <Image
              source={toExpoImageSource(poster)}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              accessibilityIgnoresInvertColors
            />
          ) : null}
          {!hasError ? (
            <View style={styles.videoLoadingOverlay} pointerEvents="none">
              <View
                style={[
                  styles.videoLoadingIndicator,
                  { backgroundColor: loadingBackgroundColor },
                ]}
              >
                <ActivityIndicator size="small" color={loadingIndicatorColor} />
              </View>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

export default function HomeCategoryBannerCarousel({
  slides,
  isVisible,
}: HomeCategoryBannerCarouselProps) {
  const colors = useColors();
  const { width: windowWidth } = useWindowDimensions();
  const slideHeight = Math.round(Math.min(192, Math.max(176, windowWidth * 0.46)));
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const activeIndexRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [carouselWidth, setCarouselWidth] = useState(windowWidth);
  const [reduceMotion, setReduceMotion] = useState(false);
  const activeSlide = slides[activeIndex];
  const autoplayMode = getHomeBannerAutoplayMode({
    isVisible,
    slideCount: slides.length,
    isVideo: Boolean(activeSlide?.videoUrl),
  });
  const renderedSlides =
    slides.length > 1 ? [...slides, slides[0]] : slides;

  const setIndex = useCallback((index: number) => {
    activeIndexRef.current = index;
    setActiveIndex(index);
  }, []);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => undefined);

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion,
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (activeIndex >= slides.length) {
      setIndex(0);
      scrollRef.current?.scrollTo({ x: 0, animated: false });
    }
  }, [activeIndex, setIndex, slides.length]);

  const advanceToNextSlide = useCallback(() => {
    if (slides.length < 2) return;
    const currentIndex = activeIndexRef.current;
    const nextIndex = (currentIndex + 1) % slides.length;
    const targetIndex =
      currentIndex === slides.length - 1 ? slides.length : nextIndex;
    setIndex(nextIndex);
    scrollRef.current?.scrollTo({
      x: targetIndex * carouselWidth,
      animated: !reduceMotion,
    });
  }, [carouselWidth, reduceMotion, setIndex, slides.length]);

  useEffect(() => {
    if (autoplayMode !== 'timer') return undefined;

    const timer = setTimeout(() => {
      advanceToNextSlide();
    }, HOME_BANNER_IMAGE_AUTOPLAY_MS);

    return () => clearTimeout(timer);
  }, [activeIndex, advanceToNextSlide, autoplayMode]);

  const handleScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!carouselWidth) return;
      const physicalIndex = Math.max(
        0,
        Math.round(event.nativeEvent.contentOffset.x / carouselWidth),
      );
      if (physicalIndex >= slides.length) {
        setIndex(0);
        scrollRef.current?.scrollTo({ x: 0, animated: false });
        return;
      }
      setIndex(physicalIndex);
    },
    [carouselWidth, setIndex, slides.length],
  );

  const goToSlide = useCallback(
    (index: number) => {
      setIndex(index);
      scrollRef.current?.scrollTo({
        x: index * carouselWidth,
        animated: !reduceMotion,
      });
    },
    [carouselWidth, reduceMotion, setIndex],
  );

  if (slides.length === 0) return null;

  return (
    <View
      style={styles.carousel}
      testID="home-category-banner-carousel"
      accessibilityLabel="Explore property categories"
      onLayout={(event) => {
        const nextWidth = event.nativeEvent.layout.width;
        if (nextWidth > 0 && nextWidth !== carouselWidth) {
          setCarouselWidth(nextWidth);
          scrollRef.current?.scrollTo({
            x: activeIndexRef.current * nextWidth,
            animated: false,
          });
        }
      }}
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onMomentumScrollEnd={handleScrollEnd}
        onScrollEndDrag={handleScrollEnd}
        accessibilityLabel="Property category banners. Swipe to browse."
        testID="home-category-banner-scroll"
        style={styles.scroller}
        contentContainerStyle={styles.scrollerContent}
      >
        {renderedSlides.map((slide, index) => {
          const isLoopClone = index >= slides.length;
          const logicalIndex = index % slides.length;
          const loopCloneSuffix = isLoopClone ? '-loop-clone' : '';
          const showBannerCopy = shouldShowHomeBannerCopy(slide.videoUrl);
          return (
          <View
            key={isLoopClone ? `${slide.id}-loop-clone` : slide.id}
            style={[
              styles.slidePage,
              { width: carouselWidth, height: slideHeight + 20 },
            ]}
          >
          <View
            style={[
              styles.cardShadow,
              {
                width: Math.max(0, carouselWidth - 20),
                height: slideHeight,
                borderRadius: colors.radii?.xl ?? 22,
                backgroundColor: colors.background,
                shadowColor: colors.shadow,
              },
            ]}
          >
          <View
            style={[
              styles.slide,
              {
                width: '100%',
                height: '100%',
                borderColor: colors.glassBorder,
                borderRadius: colors.radii?.xl ?? 22,
              },
            ]}
            accessibilityLabel={`${slide.eyebrow}. ${slide.title}. ${slide.subtitle}`}
            accessibilityElementsHidden={isLoopClone}
            importantForAccessibility={
              isLoopClone ? 'no-hide-descendants' : 'auto'
            }
            testID={`home-category-slide-${logicalIndex + 1}${loopCloneSuffix}`}
          >
            <WaveEdgeMask
              width={Math.max(0, carouselWidth - 20)}
              height={slideHeight}
              style={StyleSheet.absoluteFill}
            >
            <NavyGradientSurface
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: colors.actionDeep }]}
            />
            {slide.videoUrl && !isLoopClone && isVisible && logicalIndex === activeIndex ? (
              <BannerVideo
                uri={slide.videoUrl}
                poster={slide.image}
                loop={autoplayMode !== 'video-end'}
                shouldAdvance={autoplayMode === 'video-end'}
                onFinished={advanceToNextSlide}
                loadingBackgroundColor={colors.actionGlassStrong}
                loadingIndicatorColor={colors.primaryForeground}
              />
            ) : (
              slide.image ? (
                <Image
                  source={toExpoImageSource(slide.image)}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  transition={reduceMotion ? 0 : 350}
                  accessibilityIgnoresInvertColors
                />
              ) : null
            )}
            <LinearGradient
              colors={['transparent', colors.actionGlassSoft, colors.actionGlass]}
              locations={[0, 0.42, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={[styles.bottomGradient, { height: Math.round(slideHeight * 0.6) }]}
              pointerEvents="none"
            />
            {showBannerCopy ? (
              <View style={styles.copy} pointerEvents="none">
                <View style={styles.eyebrowGroup}>
                  <View style={[styles.goldRule, { backgroundColor: colors.splashWhite }]} />
                  <Text
                    style={[styles.eyebrow, { color: colors.splashWhite }]}
                    numberOfLines={1}
                  >
                    {slide.eyebrow}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.title,
                    {
                      color: colors.primaryForeground,
                    },
                  ]}
                  numberOfLines={2}
                >
                  {slide.title}
                </Text>
                <Text
                  style={[
                    styles.subtitle,
                    {
                      color: colors.primaryForeground,
                    },
                  ]}
                  numberOfLines={2}
                >
                  {slide.subtitle}
                </Text>
              </View>
            ) : null}
            </WaveEdgeMask>
            <Svg
              width="100%"
              height={18}
              viewBox="0 0 400 26"
              preserveAspectRatio="none"
              style={styles.bottomWave}
              pointerEvents="none"
            >
              <Path
                d="M0 8 C52 1 82 2 132 9 S214 19 264 11 S346 1 400 8"
                fill="none"
                stroke={colors.splashWhite}
                strokeWidth={1.25}
              />
            </Svg>
          </View>
          </View>
          </View>
          );
        })}
      </ScrollView>
      {slides.length > 1 ? (
        <View
          style={styles.pagination}
          accessibilityLabel={`Slide ${activeIndex + 1} of ${slides.length}`}
          testID="home-category-banner-pagination"
        >
          <View style={styles.dots}>
            {slides.map((slide, index) => {
              const selected = index === activeIndex;
              return (
                <Pressable
                  key={slide.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Show ${slide.eyebrow} banner`}
                  testID={`home-category-dot-${index + 1}`}
                  onPress={() => goToSlide(index)}
                  hitSlop={8}
                  style={styles.dotHitArea}
                >
                  <NavyGradientSurface
                    style={[
                      styles.dot,
                      {
                        width: selected ? 23 : 6,
                        backgroundColor: selected
                          ? colors.action
                          : colors.border,
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.paginationLabel, { color: colors.mutedForeground }]}>
            DISCOVER
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  carousel: {
    width: '100%',
    alignSelf: 'stretch',
  },
  scroller: {
    width: '100%',
    overflow: 'hidden',
  },
  scrollerContent: {
    alignItems: 'stretch',
  },
  slidePage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  slide: {
    overflow: 'hidden',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  cardShadow: {
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 7,
    elevation: 2,
  },
  videoLoadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoLoadingIndicator: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomGradient: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
  },
  bottomWave: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
  },
  eyebrowGroup: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 7,
  },
  goldRule: {
    width: 18,
    height: 2,
    flexShrink: 0,
  },
  eyebrow: {
    flexShrink: 1,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 9,
    letterSpacing: 1.35,
    textTransform: 'uppercase',
  },
  copy: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 23,
    alignItems: 'flex-start',
  },
  title: {
    maxWidth: '100%',
    fontFamily: 'Inter_700Bold',
    fontSize: 25,
    lineHeight: 30,
    letterSpacing: -0.35,
  },
  subtitle: {
    marginTop: 4,
    maxWidth: 310,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: 0.1,
  },
  pagination: {
    minHeight: 38,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: -8,
  },
  dotHitArea: {
    minWidth: 23,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    height: 6,
    borderRadius: 8,
  },
  paginationLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 9,
    letterSpacing: 1.8,
  },
});