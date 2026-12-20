import { Image } from 'expo-image';
import { VideoView, useVideoPlayer } from 'expo-video';
import { setAudioModeAsync } from 'expo-audio';
import { LinearGradient } from 'expo-linear-gradient';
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
  const slideHeight = Math.round(Math.min(210, Math.max(200, windowWidth * 0.54)));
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
              { width: carouselWidth, height: slideHeight + 34 },
            ]}
          >
          <View
            style={[
              styles.cardShadow,
              {
                width: carouselWidth,
                height: slideHeight,
                borderRadius: 26,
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
                borderColor: colors.marketplaceSurface + '40',
                borderRadius: 26,
              },
            ]}
            accessibilityLabel={`${slide.eyebrow}. ${slide.title}. ${slide.subtitle}`}
            accessibilityElementsHidden={isLoopClone}
            importantForAccessibility={
              isLoopClone ? 'no-hide-descendants' : 'auto'
            }
            testID={`home-category-slide-${logicalIndex + 1}${loopCloneSuffix}`}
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
              colors={['transparent', colors.marketplaceHeroMid, colors.marketplaceHeroBottom]}
              locations={[0, 0.48, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            {showBannerCopy ? (
              <View style={styles.copy} pointerEvents="none">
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
            <View style={styles.categoryBadge} pointerEvents="none">
              <Text style={[styles.eyebrow, { color: colors.marketplaceSurface }]} numberOfLines={1}>
                {slide.eyebrow}
              </Text>
            </View>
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
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardShadow: {
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 5,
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
  categoryBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    maxWidth: '72%',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.20)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.40)',
  },
  eyebrow: {
    flexShrink: 1,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
  },
  copy: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 18,
    alignItems: 'flex-start',
  },
  title: {
    maxWidth: '100%',
    fontFamily: 'Inter_700Bold',
    fontSize: 22,
    lineHeight: 25,
    letterSpacing: -0.2,
  },
  subtitle: {
    marginTop: 6,
    maxWidth: 310,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.1,
  },
  pagination: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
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
});