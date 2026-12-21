/**
 * PropertyMediaStrip
 *
 * Horizontal thumbnail row placed directly below the hero image on the
 * property detail page. Shows up to 4 image thumbnails + a "Video" tile,
 * exactly like the reference screenshot.
 *
 * Tapping a thumbnail selects it (highlighted border) and scrolls the
 * hero gallery to that image. Tapping Video opens the fullscreen player.
 */
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator, Image, Modal, Pressable,
  ScrollView, StatusBar, StyleSheet, TouchableOpacity, View,
} from 'react-native';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { setAudioModeAsync } from 'expo-audio';
import { VideoView, useVideoPlayer, type VideoPlayer, type VideoSource } from 'expo-video';
import { Feather } from '@expo/vector-icons';
import { propertyImages, type Property } from '@/lib/properties';
import { useColors } from '@/hooks/useColors';
import brandColors from '@/constants/colors';
import { VideoWatermark } from '@/components/VideoWatermark';
import { glassControlStyle } from '@/components/glassControls';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

// ─── Constants ─────────────────────────────────────────────────────────────────
const THUMB_SIZE  = 52;   // square thumbnail size
const THUMB_RADIUS = 8;
const STRIP_H     = THUMB_SIZE + 18; // strip total height (padding included)
const MAX_THUMBS  = 5;    // max image thumbnails to show

function PropertyFullscreenVideo({
  source, muted, onPlayerReady, onBufferingChange, onPlayingChange, onError, onFinished,
}: {
  source: VideoSource;
  muted: boolean;
  onPlayerReady: (player: VideoPlayer) => void;
  onBufferingChange: (buffering: boolean) => void;
  onPlayingChange: (playing: boolean) => void;
  onError: () => void;
  onFinished: () => void;
}) {
  const player = useVideoPlayer(source, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.muted = muted;
    videoPlayer.volume = 1;
    videoPlayer.play();
  });

  React.useEffect(() => {
    onPlayerReady(player);
    const statusSubscription = player.addListener('statusChange', ({ status }) => {
      onBufferingChange(status === 'loading');
      if (status === 'error') onError();
    });
    const playingSubscription = player.addListener('playingChange', ({ isPlaying }) => {
      onPlayingChange(isPlaying);
    });
    const completionSubscription = player.addListener('playToEnd', onFinished);
    return () => {
      statusSubscription.remove();
      playingSubscription.remove();
      completionSubscription.remove();
    };
  }, [onBufferingChange, onError, onFinished, onPlayerReady, onPlayingChange, player]);

  React.useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  return <VideoView player={player} style={fs.video} contentFit="contain" nativeControls={false} />;
}

// ─── Component ─────────────────────────────────────────────────────────────────
export function PropertyMediaStrip({
  property,
  activeIndex,
  onSelect,
  compact = false,
  variant = 'default',
}: {
  property: Property;
  activeIndex: number;
  onSelect: (index: number) => void;
  compact?: boolean;
  variant?: 'default' | 'detail';
}) {
  const colors = useColors();
  const isDetailVariant = variant === 'detail' && !compact;
  const thumbSize = compact ? 42 : isDetailVariant ? 66 : THUMB_SIZE;
  const [videoVisible,  setVideoVisible]  = useState(false);
  const [isBuffering,   setIsBuffering]   = useState(true);
  const [hasError,      setHasError]      = useState(false);
  const [isMuted,       setIsMuted]       = useState(false);
  const [isPlaying,     setIsPlaying]     = useState(false);
  const videoPlayerRef = useRef<VideoPlayer | null>(null);
  const stripRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [stripOffset, setStripOffset] = useState(0);
  const [stripWidth, setStripWidth] = useState(0);
  const [stripContentWidth, setStripContentWidth] = useState(0);

  const images     = propertyImages(property);
  const thumbs     = images.slice(0, MAX_THUMBS);

  // Prefer bundled asset; fall back to remote URI
  const videoSource: { uri: string } | number | null =
    property.videoAsset != null
      ? property.videoAsset
      : property.videoUrl
      ? { uri: property.videoUrl }
      : null;
  const hasVideo = videoSource !== null;
  const canScrollLeft = stripOffset > 4;
  const canScrollRight = stripOffset < stripContentWidth - stripWidth - 4;

  function moveStrip(direction: -1 | 1) {
    const step = (thumbSize + 8) * 2;
    const nextOffset = Math.max(
      0,
      Math.min(stripOffset + direction * step, Math.max(0, stripContentWidth - stripWidth)),
    );
    stripRef.current?.scrollTo({ x: nextOffset, animated: true });
    setStripOffset(nextOffset);
  }

  async function openVideo() {
    // Enable audio on iOS even in silent mode
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
        shouldPlayInBackground: false,
      });
    } catch {}
    setIsBuffering(true);
    setHasError(false);
    setIsPlaying(true);
    setVideoVisible(true);
  }
  function closeVideo() {
    videoPlayerRef.current?.pause();
    if (videoPlayerRef.current) videoPlayerRef.current.currentTime = 0;
    setIsPlaying(false);
    setVideoVisible(false);
  }
  function toggleMute() {
    const next = !isMuted;
    setIsMuted(next);
    if (videoPlayerRef.current) videoPlayerRef.current.muted = next;
  }
  function togglePlay() {
    if (isPlaying) {
      videoPlayerRef.current?.pause();
    } else {
      videoPlayerRef.current?.play();
    }
    setIsPlaying((p) => !p);
  }

  return (
    <>
      {/* ── Thumbnail Strip ─────────────────────────────────────────── */}
      <NavyGradientSurface style={[
        s.strip,
        isDetailVariant && s.detailStrip,
        compact && s.compactStrip,
        { backgroundColor: isDetailVariant ? colors.marketplaceCanvas : colors.card, borderBottomColor: isDetailVariant ? colors.marketplaceCanvas : colors.border },
      ]}>
        <ScrollView
          ref={stripRef}
          horizontal
          nestedScrollEnabled
          directionalLockEnabled
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[s.row, isDetailVariant && s.detailRow, compact && s.compactRow]}
          scrollEventThrottle={16}
          onLayout={(event) => setStripWidth(event.nativeEvent.layout.width)}
          onContentSizeChange={(width) => setStripContentWidth(width)}
          onScroll={(event) => setStripOffset(event.nativeEvent.contentOffset.x)}
        >
          {thumbs.map((src, i) => {
            const selected = i === activeIndex;
            return (
              <Pressable
                key={i}
                onPress={() => onSelect(i)}
                style={[
                  s.thumb,
                  isDetailVariant && s.detailThumb,
                  compact && s.compactThumb,
                  isDetailVariant ? { borderColor: selected ? colors.marketplaceGold : 'transparent' } : null,
                  selected && (isDetailVariant ? [s.detailThumbSelected, { shadowColor: colors.marketplaceNavy }] : s.thumbSelected),
                ]}
                accessibilityLabel={`Property image ${i + 1}`}
              >
                <Image source={src} style={s.thumbImg} resizeMode="cover" />
                {/* Selected overlay tint */}
                {selected && <View style={s.thumbOverlay} />}
              </Pressable>
            );
          })}

          {/* Video tile */}
          <NavyGradientPressable
            onPress={hasVideo ? openVideo : undefined}
            style={[
              s.videoTile,
              isDetailVariant && s.detailVideoTile,
              compact && s.compactVideoTile,
              isDetailVariant ? { borderColor: colors.marketplaceBlue, backgroundColor: colors.marketplaceBlue } : null,
              !hasVideo && s.videoTileDim,
            ]}
            accessibilityLabel="Play property video tour"
          >
            {/* Blurred background from first image */}
            {images[0] && (
              <Image
                source={images[0]}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                blurRadius={8}
              />
            )}
            {/* Dark scrim */}
            <View style={s.videoScrim} />
            {/* Play button */}
            <View style={s.playBtn}>
              <Feather name="play" size={14} color={colors.splashWhite} />
            </View>
            <Text style={s.videoLabel}>Video</Text>
          </NavyGradientPressable>
        </ScrollView>
        {canScrollLeft && (
          <NavyGradientPressable
            onPress={(event) => {
              event.stopPropagation();
              moveStrip(-1);
            }}
                style={[s.stripArrow, isDetailVariant && s.detailStripArrow, compact && s.compactStripArrow, s.stripArrowLeft, glassControlStyle(colors, 'utility')]}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel="Scroll property images left"
          >
            <Feather name="chevron-left" size={15} color="#FFFDF7" />
          </NavyGradientPressable>
        )}
        {canScrollRight && (
          <NavyGradientPressable
            onPress={(event) => {
              event.stopPropagation();
              moveStrip(1);
            }}
                style={[s.stripArrow, isDetailVariant && s.detailStripArrow, compact && s.compactStripArrow, s.stripArrowRight, glassControlStyle(colors, 'utility')]}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel="Scroll property images right"
          >
            <Feather name="chevron-right" size={15} color="#FFFDF7" />
          </NavyGradientPressable>
        )}
      </NavyGradientSurface>

      {/* ── Fullscreen Video Player ──────────────────────────────────── */}
      <Modal
        visible={videoVisible}
        animationType="none"
        statusBarTranslucent
        supportedOrientations={['portrait', 'landscape']}
        onRequestClose={closeVideo}
      >
        <StatusBar hidden />
        <NavyGradientSurface style={fs.container}>

          {/* Close */}
          <NavyGradientPressable style={[fs.closeBtn, glassControlStyle(colors, 'utility')]} onPress={closeVideo} hitSlop={14}>
            <View style={fs.closeBtnInner}>
              <Feather name="x" size={20} color="#FFFDF7" />
            </View>
          </NavyGradientPressable>

          {hasError ? (
            <View style={fs.errorBox}>
              <Feather name="alert-circle" size={36} color={colors.splashWhite} />
              <Text style={fs.errorText}>Video load nahi ho saka</Text>
              <NavyGradientPressable onPress={closeVideo} style={[fs.errorClose, glassControlStyle(colors, 'utility')]}>
                <Text style={fs.errorCloseText}>Close</Text>
              </NavyGradientPressable>
            </View>
          ) : (
            <>
              {/* Video — unmuted by default, no native controls */}
              <Pressable style={fs.videoWrap} onPress={togglePlay}>
                <PropertyFullscreenVideo
                  source={videoSource!}
                  muted={isMuted}
                  onPlayerReady={(player) => { videoPlayerRef.current = player; }}
                  onBufferingChange={setIsBuffering}
                  onPlayingChange={setIsPlaying}
                  onError={() => setHasError(true)}
                  onFinished={closeVideo}
                />
                <VideoWatermark />
              </Pressable>

              {/* Buffering spinner */}
              {isBuffering && (
                <View style={fs.bufferOverlay} pointerEvents="none">
                  <ActivityIndicator size="large" color={colors.splashWhite} />
                </View>
              )}

              {/* Play/Pause centre indicator (shows briefly on tap) */}
              {!isPlaying && !isBuffering && (
                <View style={fs.pauseIcon} pointerEvents="none">
                  <Feather name="play" size={38} color="#FFFDF7" />
                </View>
              )}

              {/* ── Custom Controls Bar ── */}
              <View style={fs.controlBar}>
                {/* Mute / Unmute button */}
                <NavyGradientPressable
                  onPress={toggleMute}
                  style={[fs.muteBtn, glassControlStyle(colors, 'utility')]}
                  activeOpacity={0.8}
                  accessibilityLabel={isMuted ? 'Unmute video' : 'Mute video'}
                >
                  <Feather
                    name={isMuted ? 'volume-x' : 'volume-2'}
                    size={18}
                    color={colors.splashWhite}
                  />
                  <Text style={[fs.muteBtnLabel, { color: colors.splashWhite }]}>
                    {isMuted ? 'Unmute' : 'Sound On'}
                  </Text>
                </NavyGradientPressable>

                {/* Property title */}
                <View style={fs.titleWrap}>
                  <Feather name="video" size={12} color={colors.splashWhite} />
                  <Text style={fs.titleText} numberOfLines={1}>{property.title}</Text>
                </View>
              </View>
            </>
          )}
        </NavyGradientSurface>
      </Modal>
    </>
  );
}

export function PropertyVideoModal({
  property,
  videoSource,
  visible,
  onClose,
}: {
  property: Property;
  videoSource: VideoSource;
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useColors();
  const [isBuffering, setIsBuffering] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const videoPlayerRef = useRef<VideoPlayer | null>(null);

  const closeVideo = () => {
    videoPlayerRef.current?.pause();
    if (videoPlayerRef.current) videoPlayerRef.current.currentTime = 0;
    setIsPlaying(false);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="none"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={closeVideo}
    >
      <StatusBar hidden />
      <NavyGradientSurface style={fs.container}>
        <NavyGradientPressable style={[fs.closeBtn, glassControlStyle(colors, 'utility')]} onPress={closeVideo} hitSlop={14}>
          <View style={fs.closeBtnInner}>
            <Feather name="x" size={20} color="#FFFDF7" />
          </View>
        </NavyGradientPressable>

        {hasError ? (
          <View style={fs.errorBox}>
            <Feather name="alert-circle" size={36} color={brandColors.light.splashWhite} />
            <Text style={fs.errorText}>Video load nahi ho saka</Text>
              <NavyGradientPressable onPress={closeVideo} style={[fs.errorClose, glassControlStyle(colors, 'utility')]}>
              <Text style={fs.errorCloseText}>Close</Text>
            </NavyGradientPressable>
          </View>
        ) : (
          <>
            <Pressable style={fs.videoWrap} onPress={() => {
              if (isPlaying) videoPlayerRef.current?.pause();
              else videoPlayerRef.current?.play();
              setIsPlaying((current) => !current);
            }}>
              <PropertyFullscreenVideo
                source={videoSource}
                muted={isMuted}
                onPlayerReady={(player) => { videoPlayerRef.current = player; }}
                onBufferingChange={setIsBuffering}
                onPlayingChange={setIsPlaying}
                onError={() => setHasError(true)}
                onFinished={closeVideo}
              />
              <VideoWatermark />
            </Pressable>

            {isBuffering && (
              <View style={fs.bufferOverlay} pointerEvents="none">
                <ActivityIndicator size="large" color={brandColors.light.splashWhite} />
              </View>
            )}

            {!isPlaying && !isBuffering && (
              <View style={fs.pauseIcon} pointerEvents="none">
                <Feather name="play" size={38} color="#FFFDF7" />
              </View>
            )}

            <View style={fs.controlBar}>
              <NavyGradientPressable
                onPress={() => {
                  const next = !isMuted;
                  setIsMuted(next);
                  if (videoPlayerRef.current) videoPlayerRef.current.muted = next;
                }}
                style={[fs.muteBtn, glassControlStyle(colors, 'utility')]}
                activeOpacity={0.8}
                accessibilityLabel={isMuted ? 'Unmute video' : 'Mute video'}
              >
                <Feather name={isMuted ? 'volume-x' : 'volume-2'} size={18} color={brandColors.light.splashWhite} />
                <Text style={[fs.muteBtnLabel, { color: brandColors.light.splashWhite }]}>
                  {isMuted ? 'Unmute' : 'Sound On'}
                </Text>
              </NavyGradientPressable>
              <View style={fs.titleWrap}>
                <Feather name="video" size={12} color={brandColors.light.splashWhite} />
                <Text style={fs.titleText} numberOfLines={1}>{property.title}</Text>
              </View>
            </View>
          </>
        )}
      </NavyGradientSurface>
    </Modal>
  );
}

// ─── Strip styles ───────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  strip: {
    height: STRIP_H,
    borderBottomWidth: 1,
    position: 'relative',
  },
  detailStrip: { height: STRIP_H + 24, borderBottomWidth: 0 },
  compactStrip: { height: 70 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  detailRow: { paddingHorizontal: 20 },
  compactRow: { paddingHorizontal: 10, paddingVertical: 7, gap: 6 },
  stripArrow: {
    position: 'absolute',
    top: 22,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 31, 63, 0.88)',
    borderWidth: 1,
    borderColor: brandColors.light.splashWhite + 'A6',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
  },
  stripArrowLeft: { left: 4 },
  stripArrowRight: { right: 4 },
  compactStripArrow: { top: 15, width: 24, height: 24, borderRadius: 12 },
  detailStripArrow: { top: 33 },

  /* Image thumbnails */
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_RADIUS,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  thumbSelected: {
    borderColor: brandColors.light.splashWhite,
  },
  detailThumb: { width: 66, height: 66, borderRadius: 11 },
  detailThumbSelected: {
    shadowOpacity: 0.12,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  compactThumb: { width: 42, height: 42, borderRadius: 7 },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: brandColors.light.splashWhite + '26',
  },

  /* Video tile */
  videoTile: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_RADIUS,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: brandColors.light.splashNavy,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brandColors.light.splashNavy,
    gap: 4,
  },
  detailVideoTile: { width: 66, height: 66, borderRadius: 11 },
  compactVideoTile: { width: 42, height: 42, borderRadius: 7 },
  videoTileDim: {
    opacity: 0.5,
  },
  videoScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 31, 63, 0.62)',
  },
  playBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 31, 63, 0.85)',
    borderWidth: 1.5,
    borderColor: brandColors.light.splashWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoLabel: {
    color: '#FFFDF7',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    zIndex: 1,
  },
});

// ─── Fullscreen styles ──────────────────────────────────────────────────────────
const fs = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#001F3F' },

  /* Video fills the screen; tap to play/pause */
  videoWrap: { ...StyleSheet.absoluteFill },
  video:     { flex: 1 },

  /* Close button — top right */
  closeBtn: { position: 'absolute', top: 48, right: 16, zIndex: 30 },
  closeBtnInner: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(0, 31, 63, 0.60)',
    borderWidth: 1.5, borderColor: 'rgba(255, 253, 247, 0.2)',
    alignItems: 'center', justifyContent: 'center',
  },

  /* Buffering */
  bufferOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0, 31, 63, 0.35)',
    zIndex: 10,
  },

  /* Pause icon shown in centre when paused */
  pauseIcon: {
    position: 'absolute', alignSelf: 'center',
    top: '50%', marginTop: -30,
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: 'rgba(0, 31, 63, 0.5)',
    alignItems: 'center', justifyContent: 'center',
    zIndex: 10,
  },

  /* Bottom control bar */
  controlBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 32, paddingTop: 14,
    backgroundColor: 'rgba(0, 31, 63, 0.6)',
    zIndex: 20,
    gap: 12,
  },

  /* Mute / Unmute pill button */
  muteBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: brandColors.light.splashWhite + '1F',
    borderWidth: 1.5, borderColor: brandColors.light.splashWhite + '66',
    borderRadius: 20,
    minHeight: 36,
    paddingHorizontal: 14, paddingVertical: 4,
  },
  muteBtnLabel: {
    fontFamily: 'Inter_600SemiBold', fontSize: 12, letterSpacing: 0.3,
  },

  /* Title area */
  titleWrap: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6,
    justifyContent: 'flex-end',
  },
  titleText: {
    color: '#FFFDF7', fontWeight: '600', fontSize: 12,
    flex: 1, textAlign: 'right', opacity: 0.85,
  },

  /* Error state */
  errorBox:       { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  errorText:      { color: brandColors.light.splashWhite, fontWeight: '700', fontSize: 15 },
  errorClose:     { marginTop: 8, minHeight: 36, paddingHorizontal: 24, paddingVertical: 6, backgroundColor: brandColors.light.splashGold, borderRadius: 10 },
  errorCloseText: { color: '#FFFDF7', fontFamily: 'Inter_600SemiBold', fontSize: 13 },
});
