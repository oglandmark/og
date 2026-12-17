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

export function prepareSplashHtml(source: string): string {
  if (!controlPanelMarkup.test(source)) {
    throw new Error('Splash reference is missing its expected control panel.');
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
    (!source.includes(legacyLogoGradient) && !source.includes(navyLogoGradient))
  ) {
    throw new Error('Splash reference changed; update the splash adapter.');
  }

  return source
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
    .replace(dynamicParticleRadius, '');
}
