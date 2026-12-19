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

const bannerCarousel = readFileSync(
  new URL('../components/HomeCategoryBannerCarousel.tsx', import.meta.url).pathname,
  'utf8',
);
const homeScreen = readFileSync(
  new URL('../app/(tabs)/index.tsx', import.meta.url).pathname,
  'utf8',
);

test('Home hero uses the approved local homes banner artwork and visible copy', () => {
  assert.match(homeScreen, /const HOME_HERO_IMAGE = require\('@\/assets\/images\/banner-categories\/homes\.jpg'\)/);
  assert.match(homeScreen, /source=\{HOME_HERO_IMAGE\}/);
  assert.match(homeScreen, /A Brighter Way to Home/);
  assert.match(homeScreen, /Discover properties that match your goals\./);
  assert.match(homeScreen, /Browse Homes/);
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
