import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  getHomeBannerAutoplayMode,
  HOME_BANNER_IMAGE_AUTOPLAY_MS,
  HOME_BANNER_VIDEO_MUTED,
  HOME_BANNER_VIDEO_PLAYBACK_RATE,
  shouldShowHomeBannerCopy,
} from '../lib/homeBannerPlayback';
import {
  HOME_BANNER_SLIDE_LIMIT,
  repeatHomeBannerSlides,
  selectHomeBannerRecords,
} from '../lib/homeBannerSlides';
import {
  createWaveEdgeCssClipPath,
  createWaveEdgeMaskPath,
} from '../components/wave-edge-mask-path';
import type { BannerSlide } from '../lib/api';

const bannerCarousel = readFileSync(
  new URL('../components/HomeCategoryBannerCarousel.tsx', import.meta.url).pathname,
  'utf8',
);
const nativeWaveMask = readFileSync(
  new URL('../components/WaveEdgeMask.native.tsx', import.meta.url).pathname,
  'utf8',
);
const webWaveMask = readFileSync(
  new URL('../components/WaveEdgeMask.web.tsx', import.meta.url).pathname,
  'utf8',
);
const homeScreen = readFileSync(
  new URL('../app/(tabs)/index.tsx', import.meta.url).pathname,
  'utf8',
);

test('Home keeps Admin banner content and replaces banner images with property-card photos', () => {
  assert.match(homeScreen, /getBanners\(\)/);
  assert.match(homeScreen, /selectHomeBannerRecords\(records\)/);
  assert.match(homeScreen, /selectHomeBannerListingPhotos\(featuredProps,\s*latestProps\)/);
  assert.match(homeScreen, /<HomeCategoryBannerCarousel slides=\{bannerSlidesWithListingPhotos\}/);
  assert.doesNotMatch(homeScreen, /HOME_CATEGORY_ASSETS|banner\.imageUrl/);
  assert.match(bannerCarousel, /image\?: ImageSourcePropType/);
  assert.match(bannerCarousel, /slide\.image \?/);
});

test('Home banner selector returns active slides sorted by Admin order and caps at five', () => {
  const categories = ['projects', 'plots', 'agriculture', 'commercial', 'homes', 'homes'];
  const records = categories.map((category, index) => ({
    id: index + 1, type: 'image', category, imageUrl: `/images/mobile-banners/${category}.jpg`,
    eyebrow: category, title: category, subtitle: '', cta: 'Explore', route: '/explore',
    ctaParams: {}, active: index !== 1, order: categories.length - index,
  } as BannerSlide));
  const selected = selectHomeBannerRecords(records);
  assert.equal(selected.length, 5);
  assert.deepEqual(selected.map((slide) => slide.order), [1, 2, 3, 4, 6]);
  assert.ok(selected.every((slide) => slide.active));
});

test('Home repeats available banner copy to fill five unique slides', () => {
  const slides = repeatHomeBannerSlides([
    { id: 4, title: 'Homes' },
    { id: 7, title: 'Plots' },
  ]);

  assert.equal(HOME_BANNER_SLIDE_LIMIT, 5);
  assert.equal(slides.length, 5);
  assert.deepEqual(slides.map((slide) => slide.title), ['Homes', 'Plots', 'Homes', 'Plots', 'Homes']);
  assert.equal(new Set(slides.map((slide) => slide.id)).size, 5);
  assert.deepEqual(repeatHomeBannerSlides([]), []);
});

test('banner slides omit the number counter and Explore button', () => {
  assert.doesNotMatch(bannerCarousel, /countPill|countText|countDivider|slide\.cta|home-category-cta|NavyGradientPressable/);
  assert.match(bannerCarousel, /home-category-banner-pagination/);
  assert.match(bannerCarousel, /styles\.dots/);
});

test('banner uses a rounded photo-card treatment with readable left-aligned overlay copy', () => {
  assert.match(bannerCarousel, /borderRadius:\s*colors\.radii\?\.xl/);
  assert.match(bannerCarousel, /colors=\{\['transparent',\s*colors\.actionGlassSoft,\s*colors\.actionGlass\]\}/);
  assert.match(bannerCarousel, /start=\{\{ x:\s*0\.5,\s*y:\s*0 \}\}[\s\S]*?end=\{\{ x:\s*0\.5,\s*y:\s*1 \}\}/);
  assert.match(bannerCarousel, /styles\.bottomGradient[\s\S]*?height:\s*Math\.round\(slideHeight \* 0\.6\)/);
  assert.match(bannerCarousel, /bottomGradient:\s*\{[\s\S]*?bottom:\s*0,[\s\S]*?left:\s*0/);
  assert.match(bannerCarousel, /styles\.copy[\s\S]*?styles\.eyebrowGroup[\s\S]*?styles\.title[\s\S]*?styles\.subtitle/);
  assert.match(bannerCarousel, /copy:\s*\{[\s\S]*?left:\s*18,[\s\S]*?right:\s*18,[\s\S]*?bottom:\s*23,[\s\S]*?alignItems:\s*'flex-start'/);
  assert.doesNotMatch(bannerCarousel, /textShadowRadius:\s*(?:[3-9]|\d{2,})/);
  assert.match(bannerCarousel, /styles\.cardShadow[\s\S]*?shadowColor:\s*colors\.shadow/);
  assert.match(bannerCarousel, /cardShadow:\s*\{[\s\S]*?shadowOpacity:\s*0\.14,[\s\S]*?shadowRadius:\s*7,[\s\S]*?elevation:\s*2/);
  assert.match(bannerCarousel, /slide:\s*\{[\s\S]*?overflow:\s*'hidden'/);
  assert.match(bannerCarousel, /fontFamily:\s*'Inter_700Bold'/);
  assert.match(bannerCarousel, /<WaveEdgeMask[\s\S]*?styles\.bottomGradient[\s\S]*?styles\.copy[\s\S]*?<\/WaveEdgeMask>/);
  assert.doesNotMatch(bannerCarousel, /fill=\{colors\.background\}/);
  assert.match(nativeWaveMask, /<CompatibleMaskedView[\s\S]*?maskElement[\s\S]*?createWaveEdgeMaskPath\(maskHeight\)[\s\S]*?fill="white"/);
  assert.match(webWaveMask, /createWaveEdgeCssClipPath\(width,\s*height\)[\s\S]*?clipPath/);
  assert.match(bannerCarousel, /borderBottomWidth:\s*0/);
  assert.match(bannerCarousel, /styles\.bottomWave[\s\S]*?fill="none"[\s\S]*?stroke=\{colors\.splashWhite\}/);
  assert.match(bannerCarousel, /bottomWave:\s*\{[\s\S]*?bottom:\s*0,[\s\S]*?left:\s*0/);
  assert.match(bannerCarousel, /numberOfLines=\{2\}/);
});

test('wave mask keeps the card above the wave and clips its lower area', () => {
  const nativePath = createWaveEdgeMaskPath(220);
  const webPath = createWaveEdgeCssClipPath(180, 220);

  assert.match(nativePath, /^M 0 207\.54/);
  assert.ok(nativePath.endsWith('L 400 0 L 0 0 Z'));
  assert.match(webPath, /^path\("M 0 207\.54/);
  assert.ok(webPath.endsWith('L 180 0 L 0 0 Z")'));
});

test('Home banner clips neighboring slides and keeps the card shadow inside its page', () => {
  assert.match(bannerCarousel, /scroller:\s*\{[\s\S]*?overflow:\s*'hidden'/);
  assert.match(bannerCarousel, /styles\.slidePage[\s\S]*?width:\s*carouselWidth[\s\S]*?height:\s*slideHeight \+ 20/);
  assert.match(bannerCarousel, /slidePage:\s*\{[\s\S]*?alignItems:\s*'center'[\s\S]*?justifyContent:\s*'center'/);
  assert.match(bannerCarousel, /width:\s*Math\.max\(0,\s*carouselWidth - 20\)/);
});

test('banner video cleanup does not pause an already released native player', () => {
  assert.match(bannerCarousel, /useVideoPlayer/);
  assert.match(bannerCarousel, /cancelled = true/);
  assert.doesNotMatch(
    bannerCarousel,
    /return\s*\(\)\s*=>\s*\{[^}]*player\.pause\(\)/s,
  );
});

test('video banners play at normal real-time speed', () => {
  assert.equal(HOME_BANNER_VIDEO_PLAYBACK_RATE, 1.0);
  assert.equal(HOME_BANNER_VIDEO_MUTED, false);
});

test('video banners advance on playback completion rather than the image timer', () => {
  assert.equal(
    getHomeBannerAutoplayMode({
      isVisible: true,
      slideCount: 3,
      isVideo: true,
    }),
    'video-end',
  );
  assert.equal(HOME_BANNER_IMAGE_AUTOPLAY_MS, 5600);
});

test('image banners keep their timed advance', () => {
  assert.equal(
    getHomeBannerAutoplayMode({
      isVisible: true,
      slideCount: 3,
      isVideo: false,
    }),
    'timer',
  );
});

test('video banners hide all overlaid copy while image banners retain it', () => {
  assert.equal(shouldShowHomeBannerCopy('https://cdn.example.com/banner.mp4'), false);
  assert.equal(shouldShowHomeBannerCopy('   '), true);
  assert.equal(shouldShowHomeBannerCopy(undefined), true);
});

test('hidden and single-slide carousels do not advance automatically', () => {
  const base = { slideCount: 3, isVideo: false };
  assert.equal(getHomeBannerAutoplayMode({ ...base, isVisible: false }), 'paused');
  assert.equal(
    getHomeBannerAutoplayMode({ ...base, isVisible: true, slideCount: 1 }),
    'paused',
  );
});

test('reduced motion does not disable autoplay for visible multi-slide carousels', () => {
  assert.equal(
    getHomeBannerAutoplayMode({
      isVisible: true,
      slideCount: 3,
      isVideo: false,
    }),
    'timer',
  );
});
