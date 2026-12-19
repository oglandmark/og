export const STARTUP_SPLASH_ANIMATION_DURATION_MS = 7_000;
export const STARTUP_SPLASH_LOAD_TIMEOUT_MS = 3_500;

const controlPanelMarkup = /<div id="ui">[\s\S]*?<\/div>/;
const controlHandlers = /\$\('sd'\)\.onclick=[\s\S]*?\$\('rp'\)\.onclick=[\s\S]*?playAu\(\)\};/;
const audioElementMarkup = /<audio id="au"[^>]*><\/audio>/;
const externalFontStylesheet = /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/[^"]+">/;
const insetSplashFit =
  "function fit(){const {W,H}=C,uh=RENDER?0:56,k=Math.min(innerWidth/W,(innerHeight-uh)/H);$('wrap').style.transform=`translate(-50%,-50%) translateY(${-uh/2}px) scale(${k})`}";
const fullScreenSplashFit =
  "function fit(){const {W,H}=C,k=Math.min(innerWidth/W,innerHeight/H);$('wrap').style.transform=`translate(-50%,-50%) scale(${k})`}";
const autoStartAnimation =
  "else{setF(P.get('f')||'app');(function loop(now){cur=Math.min(D,(now-t0)/1000);render(cur);if(cur<D)requestAnimationFrame(loop)})(performance.now())}";
const readyGatedAnimation =
  "else{setF(P.get('f')||'app');window.startSplashAnimation=()=>{t0=performance.now();cur=0;render(0);(function loop(now){cur=Math.min(D,(now-t0)/1000);render(cur);if(cur<D)requestAnimationFrame(loop)})(performance.now())}}";
const directElementLookup = 'const $=id=>document.getElementById(id);';
const cachedElementLookup =
  'const E=new Map(),$=id=>{let e=E.get(id);if(!e){e=document.getElementById(id);if(e)E.set(id,e)}return e};';
const buildStart = 'function build(f){';
const cachedBuildStart = 'function build(f){E.clear();';
const defaultParticleMarkup = 'pts+=`<circle id="p${i}" r="2" fill="${PT[i].c}"/>`';
const sizedParticleMarkup = 'pts+=`<circle id="p${i}" r="${PT[i].r}" fill="${PT[i].c}"/>`';
const dynamicParticleRadius = "e.setAttribute('r',p.r);";
const officialMarkPlaceholder = '__OG_LANDMARK_OFFICIAL_MARK_DATA_URI__';
const paletteColors = {
  cream: [247, 242, 229],
  creamyWhite: [255, 253, 247],
  navy: [0, 31, 63],
} as const;

function paletteColor(red: number, green: number, blue: number): readonly number[] {
  if (red === 247 && green === 242 && blue === 229) return paletteColors.cream;
  if (red === 255 && green === 253 && blue === 247) return paletteColors.creamyWhite;
  if (red === 0 && green === 31 && blue === 63) return paletteColors.navy;
  const linear = [red, green, blue].map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
  return luminance >= 0.78 ? paletteColors.creamyWhite : paletteColors.navy;
}

function normalizeSplashColors(html: string): string {
  const normalizedHex = html.replace(/#([0-9a-f]{3,8})\b/gi, (match, sourceHex: string) => {
    const expanded = sourceHex.length <= 4
      ? [...sourceHex].map((channel) => channel + channel).join('')
      : sourceHex;
    if (expanded.length !== 6 && expanded.length !== 8) return match;

    const sourceBase = expanded.slice(0, 6).toUpperCase();
    const knownPalette = sourceBase === 'F7F2E5' || sourceBase === 'FFFDF7' || sourceBase === '001F3F';
    const target = knownPalette
      ? sourceBase
      : paletteColor(
        Number.parseInt(sourceBase.slice(0, 2), 16),
        Number.parseInt(sourceBase.slice(2, 4), 16),
        Number.parseInt(sourceBase.slice(4, 6), 16),
      ).map((channel) => channel.toString(16).padStart(2, '0')).join('').toUpperCase();
    const alpha = expanded.length === 8 ? expanded.slice(6).toUpperCase() : '';
    return `#${target}${alpha}`;
  });

  return normalizedHex.replace(/\brgba?\(([^)]*)\)/gi, (match, sourceChannels: string) => {
    const parts = sourceChannels.split(',').map((part) => part.trim());
    if (parts.length < 3) return match;
    const channels = parts.slice(0, 3).map((part) => {
      const value = Number.parseFloat(part);
      return part.endsWith('%') ? value * 2.55 : value;
    });
    if (channels.some((channel) => !Number.isFinite(channel))) return match;
    const [red, green, blue] = channels as [number, number, number];
    const target = paletteColor(red, green, blue);
    const normalized = `rgb(${target.join(', ')})`;
    if (parts.length < 4) return normalized;
    const alpha = parts[3]!.startsWith('.') ? `0${parts[3]}` : parts[3];
    return `rgba(${target.join(', ')}, ${alpha})`;
  });
}

const legacySplashBackground =
  '<radialGradient id="bg" cx=".5" cy=".36" r=".8"><stop offset="0" stop-color="#0047AB"/><stop offset=".5" stop-color="#003366"/><stop offset="1" stop-color="#001F3F"/></radialGradient>';
const creamSplashBackground =
  '<radialGradient id="bg" cx=".5" cy=".36" r=".8"><stop offset="0" stop-color="#FFFDF7"/><stop offset=".5" stop-color="#F7F2E5"/><stop offset="1" stop-color="#F7F2E5"/></radialGradient>';
const legacyLogoGradient =
  '<linearGradient id="lg" gradientUnits="userSpaceOnUse" x1="30" y1="0" x2="198" y2="0"><stop offset="0" stop-color="#19C3B1"/><stop offset=".5" stop-color="#7FE0D4"/><stop offset="1" stop-color="#C9A55C"/></linearGradient>';
const navyLogoGradient =
  '<linearGradient id="lg" gradientUnits="userSpaceOnUse" x1="30" y1="0" x2="198" y2="0"><stop offset="0" stop-color="#001F3F"/><stop offset=".5" stop-color="#001F3F"/><stop offset="1" stop-color="#001F3F"/></linearGradient>';
const legacyLogoWordmark = "wmT('wm','#C9A55C','#FFFFFF')";
const navyLogoWordmark = "wmT('wm','#001F3F','#001F3F')";

export function resolveSplashAssetUri(uri: string, origin: string): string {
  const asset = new URL(uri, origin);
  const appOrigin = new URL(origin);
  if (asset.pathname.startsWith('/assets/')) {
    const metroAsset = new URL('/assets/', appOrigin);
    metroAsset.searchParams.set('unstable_path', `.${asset.pathname}`);
    asset.searchParams.forEach((value, key) => metroAsset.searchParams.set(key, value));
    return metroAsset.href;
  }
  return new URL(`${asset.pathname}${asset.search}${asset.hash}`, appOrigin).href;
}

export function prepareSplashHtml(source: string, officialMarkDataUri: string): string {
  if (!controlPanelMarkup.test(source)) {
    throw new Error('Splash reference is missing its expected control panel.');
  }
  if (!officialMarkDataUri.startsWith('data:image/png;base64,')) {
    throw new Error('Splash needs the transparent OG Landmark mark as a PNG data URI.');
  }
  if (
    !source.includes('let snd=false;') ||
    !controlHandlers.test(source) ||
    !audioElementMarkup.test(source) ||
    !source.includes(insetSplashFit) ||
    !source.includes(autoStartAnimation) ||
    !source.includes(directElementLookup) ||
    !source.includes(buildStart) ||
    !source.includes(defaultParticleMarkup) ||
    !source.includes(dynamicParticleRadius) ||
    (!source.includes(legacySplashBackground) && !source.includes(creamSplashBackground)) ||
    (!source.includes(legacyLogoGradient) && !source.includes(navyLogoGradient)) ||
    !source.includes(officialMarkPlaceholder)
  ) {
    throw new Error('Splash reference changed; update the splash adapter.');
  }

  const prepared = source
    .replace(legacySplashBackground, creamSplashBackground)
    .replace(legacyLogoGradient, navyLogoGradient)
    .replace('stroke="#C9A55C"/></g></g>', 'stroke="#001F3F"/></g></g>')
    .replace('stroke="#C9A55C" stroke-width="12"/></g>', 'stroke="#001F3F" stroke-width="12"/></g>')
    .replace(legacyLogoWordmark, navyLogoWordmark)
    .replaceAll('#9FB3CC', '#001F3F')
    .replace(controlPanelMarkup, '')
    .replace(audioElementMarkup, '')
    .replace(externalFontStylesheet, '')
    .replace(controlHandlers, '')
    .replace(insetSplashFit, fullScreenSplashFit)
    .replace(autoStartAnimation, readyGatedAnimation)
    .replace(directElementLookup, cachedElementLookup)
    .replace(buildStart, cachedBuildStart)
    .replace(defaultParticleMarkup, sizedParticleMarkup)
    .replace(dynamicParticleRadius, '')
    .replaceAll(officialMarkPlaceholder, officialMarkDataUri);

  return normalizeSplashColors(prepared);
}
