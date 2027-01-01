import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const home = readFileSync(new URL('../app/(tabs)/index.tsx', import.meta.url), 'utf8');
const explore = readFileSync(new URL('../app/(tabs)/explore.tsx', import.meta.url), 'utf8');
const projectDetail = readFileSync(new URL('../app/project/[id].tsx', import.meta.url), 'utf8');
const publicProjectCard = readFileSync(new URL('../components/PublicProjectCard.tsx', import.meta.url), 'utf8');

test('Home shows the complete Featured Properties title and fixes the known truncated label', () => {
  assert.match(home, /configuredFeaturedTitle\.toLowerCase\(\) === 'featured properti'/);
  assert.match(home, /'Featured properties'/);
  assert.match(home, /title=\{featuredTitle\}/);
});

test('Featured property cards hide seller identity and image-count overlays', () => {
  const cardStart = home.indexOf('function FeaturedPropertyCard');
  const cardEnd = home.indexOf('const fp = StyleSheet.create', cardStart);
  const featuredCard = home.slice(cardStart, cardEnd);
  assert.ok(cardStart >= 0 && cardEnd > cardStart);
  assert.doesNotMatch(featuredCard, /property\.agent|galleryStatus|galleryDots|galleryCount|agentDot|agentInitial|agentName/);
  assert.match(featuredCard, /property\.title/);
  assert.match(featuredCard, /fp\.cardActionsRow/);
  assert.match(featuredCard, /fp\.videoTourBtn/);
  assert.match(featuredCard, /fp\.viewBtn/);
});

test('Home mode tabs filter the live property feed by purpose and property type', () => {
  assert.match(home, /useState<'Buy' \| 'Rent' \| 'Plots' \| 'Commercial'>\('Buy'\)/);
  assert.match(home, /testID=\{`home-mode-\$\{mode\.toLowerCase\(\)\}`\}/);
  assert.match(home, /transaction: 'Buy' \| 'Rent' = homeMode === 'Rent' \? 'Rent' : 'Buy'/);
  assert.match(home, /const modeProps = useMemo\(\(\) => allProps\.filter/);
  assert.match(home, /homeMode === 'Plots'[\s\S]*?type\.includes\('plot'\)/);
  assert.match(home, /homeMode === 'Commercial'[\s\S]*?commercial\|shop\|office/);
  assert.doesNotMatch(home, /home-transaction-|switcher:|switchItem:|switchText:/);
});

test('Home top discovery matches the reference header, search, banner, and six categories', () => {
  assert.match(home, /testID="home-discovery-top"/);
  assert.match(home, /testID="home-menu-action"/);
  assert.match(home, /accessibilityLabel="Open navigation menu"/);
  assert.match(home, /onPress=\{\(\) => setDrawerOpen\(true\)\}/);
  assert.match(home, /<Feather name="menu" size=\{20\} color=\{colors\.marketplaceNavy\} \/>/);
  assert.match(home, /testID="home-menu-action"[\s\S]*?s\.homeHeaderIconButton/);
  assert.match(home, /<MenuDrawer open=\{drawerOpen\}/);
  assert.doesNotMatch(home, /home-messages-action|message-square/);
  assert.doesNotMatch(home, /Good morning,|Let’s find your next home/);
  assert.match(home, /pointerEvents="none" style=\{s\.homeBrandCenter\}[\s\S]*?<BrandMark compact \/>/);
  const headerIconButtonStyle = home.slice(
    home.indexOf('homeHeaderIconButton:'),
    home.indexOf('homeBellWrap:', home.indexOf('homeHeaderIconButton:')),
  );
  assert.match(headerIconButtonStyle, /width: 42, height: 42, borderRadius: 14/);
  assert.match(home, /backgroundColor: colors\.marketplaceSurface, shadowColor: colors\.marketplaceNavy/);
  assert.match(home, /homeBrandCenter: \{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' \}/);
  assert.match(home, /<NotificationBell compact \/>/);
  assert.match(home, /testID="home-search-action"[\s\S]*?router\.push\('\/explore'/);
  assert.match(home, /testID="home-filter-action"[\s\S]*?router\.push\('\/explore'/);
  assert.match(home, /homeFilterButton[\s\S]*?backgroundColor: colors\.marketplaceNavy/);
  assert.match(home, /testID="home-nearby-action"/);
  assert.match(home, /onPress=\{\(\) => \{ void handleShowNearby\(\); \}\}/);
  assert.match(home, /const handleShowNearby = useCallback/);
  assert.match(home, /<HomeCategoryBannerCarousel slides=\{bannerSlides\} isVisible=\{tabFocused\} \/>/);
  assert.match(home, /testID="home-hero-banner"/);
  assert.match(home, /testID="home-property-category-shortcuts"/);
  const categories = home.slice(
    home.indexOf('const HOME_DISCOVERY_CATEGORIES = ['),
    home.indexOf('] as const;', home.indexOf('const HOME_DISCOVERY_CATEGORIES = [')),
  );
  const categoryLabels = [...categories.matchAll(/label: '([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual(categoryLabels, ['Houses', 'Plots & Land', 'Agriculture Land', 'Commercial', 'Projects', 'Industrial']);
  assert.match(home, /propertyType: 'House'/);
  assert.match(home, /propertyType: 'Plot'/);
  assert.match(home, /propertyType: 'Agriculture Land'/);
  assert.match(home, /propertyType: 'Commercial'/);
  assert.match(home, /key: 'industrial', label: 'Industrial', propertyType: 'Industrial'/);
  assert.match(categories, /key: 'projects', label: 'Projects', propertyType: undefined, category: 'Projects'/);
  assert.match(home, /\.\.\.\(category\.category \? \{ category: category\.category \} : \{\}\)/);
  assert.match(home, /accessibilityState=\{\{ selected \}\}/);
  assert.match(explore, /if \(t === 'House'\)\s+return \['House', 'Villa', 'Duplex', 'Townhouse', 'Studio'\]\.includes\(p\.type\)/);
  assert.match(explore, /if \(t === 'Agriculture Land'\)\s+return \['Agriculture Land', 'Farm', 'Farm Land'\]\.includes\(p\.type\) \|\| \/agricultur\|farm land\/i\.test\(p\.type\)/);
  assert.match(explore, /if \(t === 'Industrial'\)\s+return \/industrial\|factory\|warehouse\/i\.test\(p\.type\)/);
  assert.match(explore, /if \(t === 'Commercial'\)\s+return \['Commercial', 'Shop', 'Office', 'Plaza', 'Building', 'Warehouse', 'Showroom', 'Hotel'\]/);
  assert.match(explore, /params\.category === 'Projects' \|\| params\.propertyType === 'Project'/);
  const top = home.slice(home.indexOf('testID="home-discovery-top"'), home.indexOf('testID="home-property-category-shortcuts"'));
  assert.ok(top.indexOf('home-menu-action') < top.indexOf('home-search-action'));
  assert.ok(top.indexOf('home-search-action') < top.indexOf('home-hero-banner'));
  assert.ok(
    home.indexOf('testID="home-property-category-shortcuts"') < home.indexOf('FEATURED PROPERTIES'),
    'the category chips should directly precede Featured Properties',
  );
  assert.match(home, /Location\.getCurrentPositionAsync\(\{ accuracy: Location\.Accuracy\.Balanced \}\)/);
  assert.match(explore, /nearMe\?: string; lat\?: string; lng\?: string; radiusKm\?: string/);
  assert.match(explore, /mapAreaSearch, setMapAreaSearch\].*= useState[^\n]*\(incomingNearbySearch\)/);
});

test('Home discovery uses the reference palette and raised controls without placeholder listings', () => {
  assert.doesNotMatch(home, /HOME_SAGE|#315F50|#F5F4EE|rgba\(35,\s*73,\s*62/);
  assert.match(home, /backgroundColor: colors\.marketplaceCanvas/);
  assert.match(home, /colors=\{\[colors\.marketplaceGlow,\s*colors\.marketplaceCanvas\]\}/);
  assert.match(home, /backgroundColor: colors\.marketplaceSurface, shadowColor: colors\.marketplaceNavy/);
  const start = home.indexOf('homeDiscoveryTop:');
  const end = home.indexOf('// Section headers', start);
  const topStyles = home.slice(start, end);
  assert.match(topStyles, /shadowOpacity|shadowRadius|elevation:/);
  assert.match(home, /banner\.type === 'video'[\s\S]*?videoUrl/);
  assert.match(home, /banner\.type === 'image' && banner\.imageUrl/);
  assert.match(home, /banner\.type === 'video'[\s\S]*?videoUrl/);
  assert.doesNotMatch(home, /selectHomeBannerListingPhotos|bannerSlidesWithListingPhotos/);
  assert.doesNotMatch(home, /HOME_CATEGORY_ASSETS|shouldUseBundledHomeBanner/);
});

test('Home sections keep a consistent, spacious vertical rhythm', () => {
  assert.match(home, /sectionHeader:\s*\{[^}]*paddingTop: 28, paddingBottom: 12/);
  assert.match(home, /agentSectionRow:\s*\{[^}]*paddingTop: 28, paddingBottom: 12/);
  assert.match(home, /toolsSectionRow:\s*\{[^}]*paddingTop: 28, paddingBottom: 12/);
  assert.match(home, /hRow:\s*\{[^}]*paddingHorizontal: 18, paddingBottom: 8/);
  assert.match(home, /latestGrid:\s*\{[^}]*paddingBottom: 8/);
  assert.match(home, /agentTrack:\s*\{[^}]*paddingBottom: 8/);
  assert.match(home, /recommendedList:\s*\{[^}]*paddingBottom: 8/);
  assert.match(home, /homeCtaStack:\s*\{[^}]*marginTop: 28, gap: 16/);
});

test('Profile keeps the complete former Home menu available without leaking admin destinations', () => {
  const profile = readFileSync(new URL('../app/(tabs)/profile.tsx', import.meta.url), 'utf8');
  for (const name of ['Home', 'Add Property', 'Search Properties', 'Favorites', 'Saved Searches',
    'OG Landmark News', 'OG Landmark Blogs', 'About Us', 'Contact Us', 'Privacy Policy', 'Terms & Conditions', 'Language']) {
    assert.ok(profile.includes(name), `Profile must expose ${name}`);
  }
  for (const route of ['/admin/', '/admin/properties', '/admin/users', '/admin/settings']) {
    assert.match(profile, new RegExp(`role === 'admin'[\\s\\S]*?${route.replaceAll('/', '\\/')}`));
  }
  assert.match(profile, /guest-menu-\$\{item\.label\.toLowerCase\(\)\.replaceAll\(' ', '-'\)\}/);
  assert.ok(profile.includes("label: 'Home', route: '/(tabs)'"));
  assert.ok(profile.includes("label: 'Add Property', route: '/(auth)/login'"));
  assert.ok(profile.includes("label: 'Search Properties', route: '/explore'"));
  assert.match(profile, /Sign In/);
  assert.match(profile, /PROFILE_INFO\['OG Landmark News'\]/);
  assert.match(profile, /PROFILE_INFO\['OG Landmark Blogs'\]/);
});

test('Home keeps the live featured list bounded and separate from the new top section', () => {
  assert.match(home, /featuredProps = useMemo\(\(\) => modeProps\.filter\(\(p\) => p\.featured\)\.slice\(0, 8\)/);
  assert.match(home, /const modeProps = useMemo\(\(\) => allProps\.filter/);
  assert.match(home, /FEATURED PROPERTIES[\s\S]*?title=\{featuredTitle\}/);
  assert.doesNotMatch(home, /const \[query,\s*setQuery\] = useState/);
});

test('Home shows every public Admin-approved agent in the moving carousel', () => {
  assert.match(home, /const publicAgents = managedAgents/);
  assert.match(home, /<AgentCarousel[\s\S]*?agents=\{publicAgents\}[\s\S]*?isVisible=\{tabFocused\}/);
  assert.doesNotMatch(home, /managedAgents\.filter\(\(agent\) => agent\.verified\)|publicAgents\.slice/);
  assert.match(home, /function AgentCarousel/);
  assert.match(home, /Business Associate profiles are reviewed by OG Landmark/);
  assert.match(home, /agentTrack/);
  const start = home.indexOf('function AgentCard');
  const end = home.indexOf('const ac =', start);
  const card = home.slice(start, end);
  assert.match(card, /backgroundColor: 'transparent'/);
  assert.doesNotMatch(card, /shadowColor:|shadowOpacity:|shadowRadius:|elevation:/);
  assert.match(card, />Call</);
  assert.match(card, />Chat</);
});

test('Home project and tool actions remain connected to real app features', () => {
  assert.match(home, /title=\{homeSections\.projectsTitle \|\| 'Exceptional developments'\} onViewAll=\{\(\) => router\.push\('\/project' as any\)\}/);
  assert.match(home, /label: 'Payment plans'[\s\S]*?kind: 'projects'/);
  assert.match(home, /tool\.kind === 'projects'[\s\S]*?category: 'Projects'/);
  assert.doesNotMatch(home, /label: 'Compare'|label: 'Installment calculator'/);
  assert.match(home, /tone: 'blue'/);
  assert.match(home, /NavyGradientSurface style=\{\[s\.toolTileIcon,\s*\{\s*backgroundColor: colors\.marketplaceNavy/);
  assert.match(home, /<Feather name=\{tool\.icon\} size=\{22\} color=\{colors\.marketplaceSurface\} \/>/);
});

test('Home project cards give long titles, locations, and prices room to fit', () => {
  const start = home.indexOf('function DevProjectCard');
  const end = home.indexOf('// ─── Recommended For You', start);
  const card = home.slice(start, end);
  assert.ok(start >= 0 && end > start, 'developer project card should be present');
  assert.match(card, /<Text[^>]*dpc\.name[^>]*>\{project\.name\}<\/Text>/);
  assert.match(card, /<Text[^>]*dpc\.type[^>]*>\{project\.area \?[^<]*<\/Text>/);
  assert.match(card, /card:\s*\{[^}]*minHeight: 272/);
  assert.doesNotMatch(card, /width: 320, height:/);
  assert.match(card, /info:\s*\{ zIndex: 1 \}/);
  assert.match(card, /statusBadge:\s*\{[^}]*maxWidth: '56%', flexShrink: 1/);
  assert.match(card, /completionBadge:\s*\{[^}]*maxWidth: '40%', flexShrink: 1/);
  assert.match(card, /project\.paymentPlanAvailable[\s\S]*?Payment plan/);
  assert.match(card, /project\.availableUnits > 0/);
  assert.match(card, /Contact for price/);
});

test('Project catalogue and details stay branded and use only supplied facts', () => {
  assert.match(explore, /SAMPLE<\/Text>/);
  assert.match(publicProjectCard, /project\.developmentStatus \|\| project\.status/);
  assert.match(publicProjectCard, /project\.city \|\| project\.district/);
  assert.match(publicProjectCard, /Location not provided/);
  assert.match(publicProjectCard, /formatPKR\(project\.startingPrice\)/);
  assert.match(projectDetail, /verificationStatus === 'Verified'/);
  assert.doesNotMatch(projectDetail, /Verified Developer/);
  assert.doesNotMatch(projectDetail, /30\.8136|73\.4519/);
  assert.doesNotMatch(projectDetail, /within 24 hours/);
  assert.match(projectDetail, /propertyCity:\s+projectCity/);
  assert.match(projectDetail, /propertyPrice:\s+projectPrice/);
  assert.match(projectDetail, /projectApiId \?\? 0/);
});

test('Home Coming Soon project card keeps its footer inside the card', () => {
  const start = home.indexOf('function ProjectComingSoonCard');
  const stylesStart = home.indexOf('const pcs = StyleSheet.create', start);
  const end = home.indexOf('});', stylesStart);
  const card = home.slice(start, end);
  assert.ok(start >= 0 && end > start, 'Coming Soon project card should be present');
  assert.match(card, /minHeight: 252/);
  assert.doesNotMatch(card, /\bheight:\s*224/);
  assert.match(card, /footerText: \{[^}]*flexShrink: 1[^}]*lineHeight: 14/);
  assert.match(card, />A better way to discover property</);
});

test('Home and Explore avoid duplicate loads and short public-feed polling', () => {
  assert.match(home, /const HOME_REFRESH_INTERVAL_MS = 60_000/);
  assert.match(explore, /const LIVE_REFRESH_INTERVAL_MS = 60_000/);
  assert.match(home, /managedAgentsLoadedRef\.current = true/);
  assert.match(explore, /devProjectsLoadedRef\.current = true/);
  assert.doesNotMatch(home, /setInterval\([^;]*15_000/);
  assert.doesNotMatch(explore, /setInterval\([^;]*15_000/);
});

test('Home drawer matches the branded marketplace reference and keeps role and language controls', () => {
  const drawerStart = home.indexOf('function MenuDrawer');
  const drawerEnd = home.indexOf('// ───', drawerStart + 1);
  const drawer = home.slice(drawerStart, drawerEnd);
  assert.ok(drawerStart >= 0 && drawerEnd > drawerStart, 'drawer component should be present');
  assert.match(drawer, /const panelWidth = Math\.min\(width \* 0\.76, 310\)/);
  assert.match(drawer, /width: panelWidth/);
  assert.match(drawer, /testID="home-drawer-gradient-hero"/);
  assert.match(drawer, /<LinearGradient[\s\S]*?colors=\{\[colors\.marketplaceDrawerHeroTop,\s*colors\.marketplaceDrawerHeroMid,\s*colors\.marketplaceDrawerHeroBottom\]\}/);
  assert.match(drawer, /<BrandMark inverse \/>/);
  assert.match(drawer, /accessibilityLabel="Close navigation menu"[\s\S]*?testID="home-drawer-close"/);
  assert.match(drawer, /marketplaceGold[\s\S]*?Welcome to OG Landmark/);
  assert.match(drawer, /accessibilityState=\{\{ selected: true \}\} testID="home-drawer-selected-home"/);
  assert.match(drawer, /drawerItems\.map[\s\S]*?home-drawer-item-\$\{item\.label\.toLowerCase\(\)\.replaceAll\(' ', '-'\)\}[\s\S]*?marketplaceLightBlue/);
  for (const label of ['Add Property', 'Search Properties', 'Favorites', 'Saved Searches']) {
    assert.ok(home.includes(`label: '${label}'`), `Explore drawer should retain ${label}`);
  }
  for (const route of ["route: '/(tabs)/post-ad'", "route: '/explore'", "route: '/(tabs)/saved'"]) {
    assert.ok(home.includes(route), `Explore drawer should retain ${route}`);
  }
  assert.match(drawer, /onPress=\{\(\) => onNavigate\('\/\(auth\)\/login'\)\}/);
  assert.match(drawer, /onPress=\{\(\) => item\.info \? onInfo\(item\.info\) : onNavigate\(item\.route\)\}/);
  assert.match(drawer, /drawerRole === 'admin'[\s\S]*?home-drawer-admin-\$\{item\.label\.toLowerCase\(\)\.replaceAll\(' ', '-'\)\}/);
  for (const route of ['/admin/', '/admin/properties', '/admin/users', '/admin/settings']) {
    assert.ok(drawer.includes(`route: '${route}'`), `Admin drawer should retain ${route}`);
  }
  assert.match(drawer, /\['en', 'ur'\] as const/);
  assert.match(drawer, /testID=\{`home-drawer-language-\$\{l\}`\}/);
  assert.match(drawer, /void setLang\(l\)/);
});
