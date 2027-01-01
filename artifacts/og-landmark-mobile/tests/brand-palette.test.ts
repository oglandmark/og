import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import colors from '../constants/colors';
import { glassControlStyle, primaryCtaShadowStyle } from '../components/glassControls';

function luminance(hex: string) {
  const channels = hex.replace('#', '').match(/.{2}/g)!.map((value) => parseInt(value, 16) / 255);
  const [r, g, b] = channels.map((value) => value <= 0.04045
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrastRatio(foreground: string, background: string) {
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function opaqueHexBase(color: string) {
  let hex = color.slice(1);
  if (hex.length === 3 || hex.length === 4) {
    hex = [...hex].map((channel) => channel + channel).join('');
  }
  return hex.slice(0, 6).toUpperCase();
}

function rgbBase(color: string) {
  const channels = color.split(',').slice(0, 3).map((channel) => Number.parseFloat(channel.trim()));
  if (channels.length !== 3 || channels.some((channel) => !Number.isFinite(channel))) return null;
  return channels
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

const polishedUiSource = readFileSync(
  resolve(fileURLToPath(new URL('../components/PolishedUI.tsx', import.meta.url))),
  'utf8',
);
const gradientSurfaceSource = readFileSync(
  resolve(fileURLToPath(new URL('../components/NavyGradientSurface.tsx', import.meta.url))),
  'utf8',
);
const gradientPressableSource = readFileSync(
  resolve(fileURLToPath(new URL('../components/NavyGradientPressable.tsx', import.meta.url))),
  'utf8',
);
const tabLayoutSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/(tabs)/_layout.tsx', import.meta.url))),
  'utf8',
);
const homeBannerSource = readFileSync(
  resolve(fileURLToPath(new URL('../components/HomeCategoryBannerCarousel.tsx', import.meta.url))),
  'utf8',
);
const postAdSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/(tabs)/post-ad.tsx', import.meta.url))),
  'utf8',
);
const agentFindSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/agent/find.tsx', import.meta.url))),
  'utf8',
);
const agentVisitsSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/agent/visits.tsx', import.meta.url))),
  'utf8',
);
const listingsSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/(tabs)/listings.tsx', import.meta.url))),
  'utf8',
);
const developerProjectSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/developer/create-project.tsx', import.meta.url))),
  'utf8',
);
const propertyDetailSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/property/[id].tsx', import.meta.url))),
  'utf8',
);
const glassCoverageSources = [
  '../app/admin/banners.tsx',
  '../app/admin/index.tsx',
  '../app/admin/properties.tsx',
  '../app/admin/reports.tsx',
  '../app/admin/users.tsx',
  '../app/post/listing.tsx',
  '../app/property/[id].tsx',
  '../app/(tabs)/messages.tsx',
  '../app/(tabs)/post-ad.tsx',
  '../app/(tabs)/profile.tsx',
  '../components/AgentAdminInbox.tsx',
  '../components/AgentProgressPanel.tsx',
  '../components/ErrorFallback.tsx',
  '../components/ExpoGoMapFallback.tsx',
  '../components/GoogleMapCanvas.tsx',
  '../components/MapAreaRange.tsx',
  '../components/MapViewComponent.native.tsx',
  '../components/PromiseSection.tsx',
  '../components/PropertyMediaStrip.tsx',
].map((path) => readFileSync(resolve(fileURLToPath(new URL(path, import.meta.url))), 'utf8'));

function collectTsxSources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? collectTsxSources(path) : entry.name.endsWith('.tsx') ? [path] : [];
  });
}

function collectMobileSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return collectMobileSourceFiles(path);
    return entry.name.endsWith('.ts') || entry.name.endsWith('.tsx') ? [path] : [];
  });
}

function hasNavyBackground(source: string, styleExpression: string): boolean {
  const navyColor = /(?:colors|brandColors\.light)\.(?:marketplaceNavy|destructive)|#001f3f|rgba\(\s*0\s*,\s*31\s*,\s*63/i;
  const hasFill = (value: string) => {
    const withoutTranslucentErrorTint = value
      .replace(
      /\$\{(?:colors|brandColors\.light)\.destructive\}[0-9a-f]{2}/gi,
      '',
      )
      .replace(
        /(?:colors|brandColors\.light)\.destructive\s*\+\s*['"]([0-9a-f]{2})['"]/gi,
        (match, alpha: string) => Number.parseInt(alpha, 16) < 0x80 ? '' : match,
      );
    return [...withoutTranslucentErrorTint.matchAll(/backgroundColor\s*:\s*([^,}\]]+)/gi)]
      .some((match) => navyColor.test(match[1] ?? ''));
  };
  if (hasFill(styleExpression)) return true;

  const styleReferences = [...styleExpression.matchAll(/\b([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)\b/g)]
    .filter((match) => !['colors', 'brandColors', 'StyleSheet'].includes(match[1] ?? ''));
  for (const reference of styleReferences) {
    const property = new RegExp(`\\b${reference[2]}\\s*:\\s*\\{`, 'g');
    let match: RegExpExecArray | null;
    while ((match = property.exec(source))) {
      const open = source.indexOf('{', match.index);
      let depth = 0;
      let quote = '';
      let escaped = false;
      for (let index = open; index < source.length; index += 1) {
        const char = source[index]!;
        if (quote) {
          if (escaped) escaped = false;
          else if (char === '\\') escaped = true;
          else if (char === quote) quote = '';
          continue;
        }
        if (char === '"' || char === "'" || char === '`') {
          quote = char;
          continue;
        }
        if (char === '{') depth += 1;
        else if (char === '}' && --depth === 0) {
          if (hasFill(source.slice(open, index + 1))) return true;
          break;
        }
      }
    }
  }
  return false;
}

test('mobile primary actions use Homepage blue with accessible white text', () => {
  assert.equal(colors.light.primaryAction, '#0047AB');
  assert.equal(colors.light.primaryActionForeground, '#FFFFFF');
  assert.equal(colors.light.goldForeground, '#3B2A05');
  assert.ok(contrastRatio(colors.light.primaryActionForeground, colors.light.primaryAction) >= 4.5);
  assert.ok(contrastRatio(colors.light.actionForeground, colors.light.action) >= 4.5);
  assert.match(polishedUiSource, /glassControlStyle\(colors,\s*'gold'\)/);
  assert.match(polishedUiSource, /color:\s*colors\.primaryActionForeground/);
});

test('mobile pages and splash use distinct background colors', () => {
  assert.equal(colors.light.background, '#F3F5F9');
  assert.equal(colors.light.surfaceTint, '#F3F5F9');
  assert.equal(colors.light.card, '#FFFFFF');
  assert.equal(colors.light.secondary, '#FFFFFF');
  assert.equal(colors.light.splashBackground, '#004D91');
  assert.equal(colors.light.splashGradientMid, '#013D7C');
  assert.equal(colors.light.splashGradientBottom, '#011748');
  assert.deepEqual(
    [
      colors.light.text,
      colors.light.primary,
      colors.light.action,
      colors.light.primaryAction,
      colors.light.primaryActionForeground,
      colors.light.gold,
    ],
    ['#001F3F', '#0047AB', '#0047AB', '#0047AB', '#FFFFFF', '#F2B84B'],
  );
});

test('legacy mobile screens inherit accessible Homepage semantic colors', () => {
  assert.equal(colors.light.background, colors.light.marketplaceCanvas);
  assert.equal(colors.light.card, colors.light.marketplaceSurface);
  assert.equal(colors.light.primary, colors.light.marketplaceBlue);
  assert.equal(colors.light.action, colors.light.marketplaceBlue);
  assert.equal(colors.light.gold, colors.light.marketplaceGold);
  assert.equal(colors.light.border, colors.light.marketplaceBorder);
  assert.equal(colors.light.selectionBackground, colors.light.marketplaceLightBlue);
  assert.ok(contrastRatio(colors.light.mutedForeground, colors.light.secondary) >= 4.5);
});

test('property detail WhatsApp actions use scoped brand colors', () => {
  assert.equal(colors.light.marketplaceWhatsApp, '#20C875');
  assert.equal(colors.light.marketplaceWhatsAppSoft, '#E7F8EF');
});

test('navy-filled UI surfaces share the splash gradient and retain translucent alpha', () => {
  assert.match(gradientSurfaceSource, /colors\.splashGradientTop,\s*colors\.splashGradientMid,\s*colors\.splashGradientBottom/);
  assert.match(gradientSurfaceSource, /locations=\{isPrimaryAction \? \[0,\s*0\.48,\s*1\] : \[0,\s*0\.44,\s*1\]\}/);
  assert.match(gradientSurfaceSource, /expanded\.length === 8[\s\S]*?\/ 255/);
  assert.match(gradientSurfaceSource, /return Number\.isFinite\(a\) \? a! : 1/);
  assert.match(gradientSurfaceSource, /if \(alpha === null && !isPrimaryAction\) return <View[\s\S]*?style=\{style\}/);
  assert.match(gradientPressableSource, /typeof style === 'function'[\s\S]*?style=\{\[rest/);
  assert.match(gradientPressableSource, /activeOpacity/);
  assert.match(polishedUiSource, /<NavyGradientSurface[\s\S]*?backgroundColor:\s*palette\.backgroundColor/);
  for (const path of [
    '../components/AuthScreenUI.tsx',
    '../components/AgentAdminInbox.tsx',
    '../components/NotificationBell.tsx',
    '../app/(tabs)/messages.tsx',
    '../app/post/listing.tsx',
  ]) {
    const source = readFileSync(resolve(fileURLToPath(new URL(path, import.meta.url))), 'utf8');
    assert.match(source, /NavyGradientSurface/, `${path} should render eligible navy fills with the shared gradient`);
  }
});

test('every JSX navy fill in app/components is gradient-backed', () => {
  const projectRoot = fileURLToPath(new URL('..', import.meta.url));
  const sourceFiles = [
    ...collectTsxSources(join(projectRoot, 'app')),
    ...collectTsxSources(join(projectRoot, 'components')),
  ];
  let foundSurface = false;

  for (const path of sourceFiles) {
    const source = readFileSync(path, 'utf8');
    const parsed = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const inspect = (node: ts.Node) => {
      if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
        const opening = ts.isJsxElement(node) ? node.openingElement : node;
        const tag = opening.tagName.getText(parsed);
        const style = opening.attributes.properties.find((attribute) =>
          ts.isJsxAttribute(attribute) && attribute.name.getText(parsed) === 'style'
        );
        if (style && ts.isJsxAttribute(style) && style.initializer && ts.isJsxExpression(style.initializer)) {
          const expression = style.initializer.expression?.getText(parsed) ?? '';
          if (['Pressable', 'TouchableOpacity'].includes(tag)) {
            assert.doesNotMatch(
              expression,
              /glassControlStyle\s*\([^)]*['"](?:action|gold|success|warning|destructive)['"]/,
              `${path}:${parsed.getLineAndCharacterOfPosition(opening.getStart(parsed)).line + 1} raw <${tag}> uses a navy glass-control fill`,
            );
          }
          const isColorSwatch = /\bresultSwatch\b/.test(expression);
          if (hasNavyBackground(source, expression) && !isColorSwatch) {
            foundSurface = true;
            assert.ok(
              ['NavyGradientSurface', 'NavyGradientPressable', 'AnimatedPressable'].includes(tag),
              `${path}:${parsed.getLineAndCharacterOfPosition(opening.getStart(parsed)).line + 1} <${tag}> still owns a navy-filled surface`,
            );
          }
        }
      }
      ts.forEachChild(node, inspect);
    };
    inspect(parsed);
  }
  assert.ok(foundSurface, 'expected to find navy-filled JSX surfaces in app/components');
});

test('mobile UI source uses only approved canvas, card, splash, and brand colors', () => {
  const projectRoot = fileURLToPath(new URL('..', import.meta.url));
  const sourceFiles = ['app', 'components', 'lib', 'constants']
    .flatMap((directory) => collectMobileSourceFiles(join(projectRoot, directory)))
    .filter((path) => !path.endsWith('/lib/splashHtml.ts'));
  const allowedBases = new Set([
    'F8F9FB',
    '004D91',
    '0047AB',
    '1A63C8',
    '074EAE',
    '003881',
    '00306F',
    '0060C0',
    '00377F',
    '00254B',
    'EA4537',
    '4285F4',
    '34A853',
    'FBBC05',
    'EA4335',
    'F2B84B',
    '20C875',
    'E7F8EF',
    '5D6F87',
    '65788F',
    'F4F7FB',
    'F3F5F9',
    'F7F9FC',
    'FFFFFF',
    'F1F5FB',
    'E3EBF6',
    'E3EDFA',
    'E5ECF4',
    'E8EEF6',
    'E9F0F9',
    'DBE6F4',
    'CFE2FA',
    'E8F0FB',
    '3B2A05',
    '013D7C',
    '011748',
    'F7F2E5',
    'FFFDF7',
    '001F3F',
  ]);
  for (const path of sourceFiles) {
    const source = readFileSync(path, 'utf8');
    for (const match of source.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
      const index = match.index ?? 0;
      if (source[index - 1] === '&') continue;
      const base = opaqueHexBase(match[0]);
      assert.ok(
        allowedBases.has(base),
        `Unexpected color ${match[0]} in ${path}`,
      );
    }
    for (const match of source.matchAll(/rgba?\(([^)]*)\)/gi)) {
      const base = rgbBase(match[1]!);
      assert.ok(base && allowedBases.has(base), `Unexpected color ${match[0]} in ${path}`);
    }
  }
});

test('Home discovery uses the reference blue palette and raised controls', () => {
  const homePath = resolve(fileURLToPath(new URL('../app/(tabs)/index.tsx', import.meta.url)));
  const source = readFileSync(homePath, 'utf8');
  assert.doesNotMatch(source, /HOME_SAGE|#315F50|#F5F4EE|#E8EEE8|#26352F|#78817B|#E5E6DF|#FFFDF8|rgba\(35,\s*73,\s*62/);
  const start = source.indexOf('homeDiscoveryTop:');
  const end = source.indexOf('// Section headers', start);
  assert.ok(start >= 0 && end > start);
  const topStyles = source.slice(start, end);
  assert.match(topStyles, /homeHeaderIconButton:[\s\S]*?borderRadius: 14/);
  assert.match(topStyles, /homeSearchRow:[\s\S]*?shadowOpacity:[\s\S]*?elevation:/);
  assert.match(topStyles, /homeModeTabSelected:[\s\S]*?shadowOpacity:[\s\S]*?elevation:/);
});

test('primary CTA buttons match the Log In gradient and share its shadow', () => {
  const glassSource = readFileSync(
    resolve(fileURLToPath(new URL('../components/glassControls.ts', import.meta.url))),
    'utf8',
  );
  const authSource = readFileSync(
    resolve(fileURLToPath(new URL('../components/AuthScreenUI.tsx', import.meta.url))),
    'utf8',
  );
  assert.match(glassSource, /primaryAction/);
  assert.match(glassSource, /colors\.action/);
  assert.match(glassSource, /backgroundColor: primaryActionColor/);
  assert.match(glassSource, /borderColor: colors\.actionGlassBorder/);
  assert.match(glassSource, /colors\.selectionBackground/);
  assert.match(glassSource, /primaryCtaShadowStyle/);
  assert.match(gradientSurfaceSource, /flattened\.backgroundColor === colors\.authActionStart/);
  assert.match(gradientSurfaceSource, /colors\.authActionStart,\s*colors\.authActionMid,\s*colors\.authActionEnd/);
  assert.match(gradientSurfaceSource, /alpha >= 0\.5 && alpha < 1/);
  assert.match(gradientSurfaceSource, /colors\.actionGlassHighlight/);
  assert.doesNotMatch(polishedUiSource, /glassHighlightStyle|actionGlassHighlight/);
  assert.match(authSource, /backgroundColor:\s*colors\.actionGlass/);
  assert.match(authSource, /isNavy\s*\?\s*colors\.primaryForeground\s*:\s*colors\.primaryActionForeground/);
  assert.match(authSource, /colors\.primaryAction/);
  const actionButton = glassControlStyle(colors.light, 'action');
  const legacyGoldButton = glassControlStyle(colors.light, 'gold');
  const sharedShadow = primaryCtaShadowStyle(colors.light);
  const utilityControl = glassControlStyle(colors.light, 'utility');
  for (const button of [actionButton, legacyGoldButton]) {
    assert.equal(button.backgroundColor, colors.light.authActionStart);
    assert.equal(button.borderColor, colors.light.authActionStart);
    assert.deepEqual(
      {
        shadowColor: button.shadowColor,
        shadowOpacity: button.shadowOpacity,
        shadowRadius: button.shadowRadius,
        shadowOffset: button.shadowOffset,
        elevation: button.elevation,
      },
      sharedShadow,
    );
  }
  assert.equal(colors.light.authActionStart, '#0060C0');
  assert.equal(colors.light.authActionMid, '#00377F');
  assert.equal(colors.light.authActionEnd, '#00254B');
  assert.equal(utilityControl.backgroundColor, colors.light.actionGlass);
  assert.equal(utilityControl.shadowOpacity, undefined);
  const mapModeSource = readFileSync(
    resolve(fileURLToPath(new URL('../components/MapViewModeControl.tsx', import.meta.url))),
    'utf8',
  );
  const exploreSource = readFileSync(
    resolve(fileURLToPath(new URL('../app/(tabs)/explore.tsx', import.meta.url))),
    'utf8',
  );
  const adminPropertiesSource = readFileSync(
    resolve(fileURLToPath(new URL('../app/admin/properties.tsx', import.meta.url))),
    'utf8',
  );
  const postAdSource = readFileSync(
    resolve(fileURLToPath(new URL('../app/(tabs)/post-ad.tsx', import.meta.url))),
    'utf8',
  );
  assert.match(mapModeSource, /glassControlStyle\(colors,\s*'utility'\)/);
  assert.match(exploreSource, /removeChip\(chip\.key\)[\s\S]*?glassControlStyle\(colors,\s*'utility'\)/);
  assert.match(adminPropertiesSource, /s\.locBtn,\s*glassControlStyle\(colors,\s*'utility'\)[\s\S]*?openInMaps\(item\)/);
  assert.doesNotMatch(postAdSource, /glassControlStyle\(colors,\s*'gold'\),\s*backgroundColor:\s*INDUSTRIAL_COLOR/);
  assert.match(homeBannerSource, /NavyGradientSurface/);
  assert.match(homeBannerSource, /styles\.dot/);
  assert.doesNotMatch(homeBannerSource, /glassControlStyle|NavyGradientPressable/);
  for (const source of glassCoverageSources) {
    assert.match(source, /glassControlStyle/);
  }
});

test('property card Call action uses an accessible navy treatment', () => {
  const propertyCardSource = readFileSync(
    resolve(fileURLToPath(new URL('../components/PropertyCard.tsx', import.meta.url))),
    'utf8',
  );
  assert.match(propertyCardSource, /ctaStyles\.callBtn[\s\S]*?glassControlStyle\(colors,\s*'action'\)/);
  assert.match(propertyCardSource, /ctaStyles\.callTxt,\s*homeCompact\s*&&\s*ctaStyles\.homeCompactText,\s*\{\s*color:\s*colors\.actionForeground\s*\}/);
  assert.match(propertyCardSource, /backgroundColor: colors\.actionGlassStrong/);
  assert.match(propertyCardSource, /backgroundColor: colors\.actionGlass,/);
});

test('mobile action surfaces use the shared glass helper or centralized auth controls', () => {
  const projectRoot = fileURLToPath(new URL('..', import.meta.url));
  for (const source of glassCoverageSources) {
    assert.match(source, /glassControlStyle/);
  }
  const authScreen = readFileSync(
    resolve(fileURLToPath(new URL('../components/AuthScreenUI.tsx', import.meta.url))),
    'utf8',
  );
  assert.match(authScreen, /glassControlStyle/);
  for (const route of ['login.tsx', 'signup.tsx', 'forgot-password.tsx']) {
    const source = readFileSync(
      resolve(fileURLToPath(new URL(`../app/(auth)/${route}`, import.meta.url))),
      'utf8',
    );
    assert.match(source, /AuthScreenFrame|AuthPrimaryButton|AuthSocialButtons|TermsPrivacyConsent/);
  }
  const bannerCarouselPath = join(projectRoot, 'components', 'HomeCategoryBannerCarousel.tsx');
  const bannerCarousel = readFileSync(bannerCarouselPath, 'utf8');
  assert.match(bannerCarousel, /NavyGradientSurface[\s\S]*?styles\.dot/);
});

test('accent and status roles stay within the three-color palette', () => {
  assert.equal(colors.light.action, '#0047AB');
  assert.equal(colors.light.teal, '#0047AB');
  assert.equal(colors.light.selectionBorder, '#0047AB');
  assert.equal(colors.light.destructive, '#001F3F');
  assert.equal(colors.light.success, '#0047AB');
  assert.equal(colors.light.warning, '#3B2A05');
  assert.equal(colors.light.primaryAction, '#0047AB');
  assert.equal(colors.light.primaryActionForeground, '#FFFFFF');
  assert.match(tabLayoutSource, /tabBarActiveTintColor:\s*colors\.marketplaceBlue/);
  assert.match(tabLayoutSource, /tabBarInactiveTintColor:\s*colors\.marketplaceMuted/);
});

test('shared gold aliases use the Homepage gold and readable foreground', () => {
  assert.equal(colors.light.gold, '#F2B84B');
  assert.equal(colors.light.goldForeground, '#3B2A05');
  assert.equal(colors.light.splashGold, '#001F3F');
});

test('selected mobile choices keep dark labels on light surfaces and clear switch states', () => {
  assert.match(postAdSource, /agriUnit === u \? colors\.selectionForeground/);
  assert.match(postAdSource, /sel \? colors\.selectionForeground : colors\.foreground/);
  assert.match(postAdSource, /sel \? colors\.selectionForeground : colors\.mutedForeground/);
  assert.match(postAdSource, /tehsil === t \? colors\.selectionForeground/);
  assert.doesNotMatch(postAdSource, /sel \? '#ffffff'/);
  assert.match(agentFindSource, /verifiedOnly \? colors\.selectionForeground/);
  assert.match(agentVisitsSource, /tab === t \? colors\.selectionForeground : colors\.border/);
  assert.match(agentVisitsSource, /tab === t \? colors\.primaryForeground : colors\.mutedForeground/);
  assert.match(listingsSource, /activeTab === t \? colors\.selectionForeground : colors\.border/);
  assert.match(listingsSource, /activeTab === t \? colors\.primaryForeground : colors\.mutedForeground/);
  assert.match(developerProjectSource, /glassControlStyle\(colors,\s*value \? 'action' : 'secondary'\)/);
  assert.match(
    propertyDetailSource,
    /<Text style=\{\[styles\.detailMapActionText,\s*\{\s*color:\s*colors\.marketplaceSurface\s*\}\]\}>Get Directions<\/Text>/,
  );
});
