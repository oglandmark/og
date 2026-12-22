const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { inflateSync } = require("node:zlib");

const projectRoot = process.cwd();
const alphaThreshold = 16;
const maskSafeFraction = 66 / 108;
const centerToleranceFraction = 0.05;

function fail(message) {
  console.error(`Brand asset check failed: ${message}`);
  process.exit(1);
}

function resolveAsset(label, configuredPath) {
  if (typeof configuredPath !== "string" || configuredPath.trim() === "") {
    fail(`${label} is not configured in the resolved Expo config.`);
  }

  const assetPath = path.resolve(projectRoot, configuredPath);
  let stat;
  try {
    stat = fs.statSync(assetPath);
  } catch {
    fail(`${label} does not exist: ${configuredPath}`);
  }
  if (!stat.isFile()) {
    fail(`${label} is not a file: ${configuredPath}`);
  }

  console.log(`✓ ${label}: ${configuredPath}`);
  return assetPath;
}

function paethPredictor(left, above, upperLeft) {
  const estimate = left + above - upperLeft;
  const leftDistance = Math.abs(estimate - left);
  const aboveDistance = Math.abs(estimate - above);
  const upperLeftDistance = Math.abs(estimate - upperLeft);

  if (leftDistance <= aboveDistance && leftDistance <= upperLeftDistance) {
    return left;
  }
  return aboveDistance <= upperLeftDistance ? above : upperLeft;
}

function getRgbaPngAlphaBounds(assetPath, { allowEmpty = false, requireSquare = true } = {}) {
  const data = fs.readFileSync(assetPath);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (data.length < 33 || !data.subarray(0, 8).equals(signature)) {
    fail(`Adaptive foreground is not a valid PNG: ${path.basename(assetPath)}`);
  }

  let width;
  let height;
  let bitDepth;
  let colorType;
  let interlaceMethod;
  const imageData = [];

  for (let offset = 8; offset + 12 <= data.length;) {
    const chunkLength = data.readUInt32BE(offset);
    const chunkType = data.toString("ascii", offset + 4, offset + 8);
    const chunkStart = offset + 8;
    const chunkEnd = chunkStart + chunkLength;
    if (chunkEnd + 4 > data.length) {
      fail(`Adaptive foreground has a truncated PNG chunk: ${chunkType}`);
    }

    if (chunkType === "IHDR") {
      width = data.readUInt32BE(chunkStart);
      height = data.readUInt32BE(chunkStart + 4);
      bitDepth = data[chunkStart + 8];
      colorType = data[chunkStart + 9];
      interlaceMethod = data[chunkStart + 12];
    } else if (chunkType === "IDAT") {
      imageData.push(data.subarray(chunkStart, chunkEnd));
    } else if (chunkType === "IEND") {
      break;
    }

    offset = chunkEnd + 4;
  }

  if (!width || !height) {
    fail(`PNG dimensions are missing: ${path.basename(assetPath)}`);
  }
  if (requireSquare && width !== height) {
    fail(`Adaptive foreground must be a square PNG; found ${width}x${height}.`);
  }
  if (bitDepth !== 8 || colorType !== 6 || interlaceMethod !== 0) {
    fail(
      "Adaptive foreground must be a non-interlaced 8-bit RGBA PNG so its visible artwork can be checked."
    );
  }

  const bytesPerPixel = 4;
  const rowLength = width * bytesPerPixel;
  const pixels = inflateSync(Buffer.concat(imageData));
  if (pixels.length !== height * (rowLength + 1)) {
    fail("Adaptive foreground PNG pixel data has an unexpected size.");
  }

  let previousRow = Buffer.alloc(rowLength);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  const visibleColors = new Set();
  const samples = {};
  const samplePoints = {
    topLeft: [0, 0],
    topRight: [width - 1, 0],
    bottomLeft: [0, height - 1],
    bottomRight: [width - 1, height - 1],
    center: [Math.floor(width / 2), Math.floor(height / 2)],
  };

  for (let y = 0; y < height; y += 1) {
    const sourceOffset = y * (rowLength + 1);
    const filter = pixels[sourceOffset];
    const row = Buffer.allocUnsafe(rowLength);

    for (let i = 0; i < rowLength; i += 1) {
      const raw = pixels[sourceOffset + i + 1];
      const left = i >= bytesPerPixel ? row[i - bytesPerPixel] : 0;
      const above = previousRow[i];
      const upperLeft = i >= bytesPerPixel ? previousRow[i - bytesPerPixel] : 0;

      switch (filter) {
        case 0:
          row[i] = raw;
          break;
        case 1:
          row[i] = (raw + left) & 0xff;
          break;
        case 2:
          row[i] = (raw + above) & 0xff;
          break;
        case 3:
          row[i] = (raw + Math.floor((left + above) / 2)) & 0xff;
          break;
        case 4:
          row[i] = (raw + paethPredictor(left, above, upperLeft)) & 0xff;
          break;
        default:
          fail(`Adaptive foreground uses unsupported PNG filter ${filter}.`);
      }
    }

    for (let x = 0; x < width; x += 1) {
      const pixelOffset = x * bytesPerPixel;
      const alpha = row[pixelOffset + 3];
      if (
        (x === 0 && y === 0) ||
        (x === width - 1 && y === 0) ||
        (x === 0 && y === height - 1) ||
        (x === width - 1 && y === height - 1) ||
        (x === samplePoints.center[0] && y === samplePoints.center[1])
      ) {
        const sample = [...row.subarray(pixelOffset, pixelOffset + bytesPerPixel)];
        if (x === 0 && y === 0) samples.topLeft = sample;
        if (x === width - 1 && y === 0) samples.topRight = sample;
        if (x === 0 && y === height - 1) samples.bottomLeft = sample;
        if (x === width - 1 && y === height - 1) samples.bottomRight = sample;
        if (x === samplePoints.center[0] && y === samplePoints.center[1]) samples.center = sample;
      }
      if (alpha > 0) {
        visibleColors.add(
          [row[pixelOffset], row[pixelOffset + 1], row[pixelOffset + 2]]
            .map((channel) => channel.toString(16).padStart(2, "0"))
            .join("")
            .toUpperCase()
        );
      }
      if (alpha >= alphaThreshold) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
    previousRow = row;
  }

  if (maxX < 0 && !allowEmpty) {
    fail("Adaptive foreground has no visible artwork.");
  }
  return { width, height, minX, minY, maxX, maxY, visibleColors, samples };
}

function checkPalette(assetPath, allowedColors, requiredColors = []) {
  const { visibleColors } = getRgbaPngAlphaBounds(assetPath, { requireSquare: false });
  const palette = [...allowedColors].map((color) => [
    Number.parseInt(color.slice(0, 2), 16),
    Number.parseInt(color.slice(2, 4), 16),
    Number.parseInt(color.slice(4, 6), 16),
  ]);

  const isAllowedPaletteColor = (color) => {
    if (allowedColors.has(color)) return true;
    const target = [
      Number.parseInt(color.slice(0, 2), 16),
      Number.parseInt(color.slice(2, 4), 16),
      Number.parseInt(color.slice(4, 6), 16),
    ];
    for (let first = 0; first < palette.length; first += 1) {
      for (let second = first + 1; second < palette.length; second += 1) {
        const start = palette[first];
        const end = palette[second];
        const vector = end.map((channel, index) => channel - start[index]);
        const lengthSquared = vector.reduce((sum, channel) => sum + channel ** 2, 0);
        const amount = target.reduce(
          (sum, channel, index) => sum + (channel - start[index]) * vector[index],
          0
        ) / lengthSquared;
        if (amount < 0 || amount > 1) continue;
        const maxChannelError = Math.max(
          ...target.map((channel, index) => Math.abs(channel - (start[index] + amount * vector[index])))
        );
        if (maxChannelError <= 2) return true;
      }
    }
    return false;
  };

  for (const color of visibleColors) {
    if (!isAllowedPaletteColor(color)) {
      fail(`${path.basename(assetPath)} contains a color outside the mobile palette: #${color}.`);
    }
  }
  for (const color of requiredColors) {
    if (!visibleColors.has(color)) {
      fail(`${path.basename(assetPath)} is missing required palette color #${color}.`);
    }
  }
}

function checkAdaptiveForeground(assetPath) {
  const bounds = getRgbaPngAlphaBounds(assetPath);
  checkPalette(assetPath, new Set(["FFFDF7"]), ["FFFDF7"]);
  const { width, height, minX, minY, maxX, maxY } = bounds;
  const safeInsetX = ((1 - maskSafeFraction) * width) / 2;
  const safeInsetY = ((1 - maskSafeFraction) * height) / 2;
  const artRight = maxX + 1;
  const artBottom = maxY + 1;
  const centerX = (minX + artRight) / 2;
  const centerY = (minY + artBottom) / 2;
  const centerOffsetX = Math.abs(centerX - width / 2);
  const centerOffsetY = Math.abs(centerY - height / 2);

  if (
    minX < safeInsetX ||
    minY < safeInsetY ||
    artRight > width - safeInsetX ||
    artBottom > height - safeInsetY
  ) {
    fail(
      `Adaptive foreground artwork extends beyond the centered 66/108 mask-safe area (visible bounds ${minX},${minY}–${maxX},${maxY} on ${width}x${height}).`
    );
  }
  if (
    centerOffsetX > width * centerToleranceFraction ||
    centerOffsetY > height * centerToleranceFraction
  ) {
    fail(
      `Adaptive foreground artwork is off-center (center offset ${centerOffsetX.toFixed(1)}px, ${centerOffsetY.toFixed(1)}px; limit ${Math.round(width * centerToleranceFraction)}px).`
    );
  }

  console.log(
    `✓ Adaptive foreground artwork is centered inside the 66/108 mask-safe area (visible bounds ${minX},${minY}–${maxX},${maxY} on ${width}x${height}).`
  );
}

function checkLauncherIcon(assetPath) {
  const { samples } = getRgbaPngAlphaBounds(assetPath);
  const corners = [
    samples.topLeft,
    samples.topRight,
    samples.bottomLeft,
    samples.bottomRight,
  ];
  const darkBlue = (pixel) =>
    pixel &&
    pixel[3] >= 250 &&
    pixel[0] < 80 &&
    pixel[1] < 100 &&
    pixel[2] > pixel[1];
  if (!corners.every(darkBlue)) {
    fail("The launcher icon must keep the supplied dark-blue full-bleed background.");
  }
  const center = samples.center;
  if (!center || center[3] < 250 || center[0] < 220 || center[1] < 220 || center[2] < 220) {
    fail("The launcher icon must show the supplied white logo at its center.");
  }
  console.log("✓ Launcher icon has a full-bleed dark-blue background and white center mark.");
}

const expoConfigResult = spawnSync("pnpm", ["exec", "expo", "config", "--json"], {
  cwd: projectRoot,
  encoding: "utf8",
});

if (expoConfigResult.error || expoConfigResult.status !== 0) {
  fail(
    `Could not resolve Expo config with "pnpm exec expo config --json". ${
      expoConfigResult.stderr || expoConfigResult.error?.message || ""
    }`.trim()
  );
}

let config;
try {
  config = JSON.parse(expoConfigResult.stdout);
} catch {
  fail("Expo config command did not return valid JSON.");
}

console.log("Resolved Expo config successfully.");
const appIcon = resolveAsset("iOS app icon", config.ios?.icon ?? config.icon);
checkLauncherIcon(appIcon);
const adaptiveForeground = resolveAsset(
  "Android adaptive foreground",
  config.android?.adaptiveIcon?.foregroundImage
);
checkAdaptiveForeground(adaptiveForeground);

const splashPlugin = config.plugins?.find(
  (plugin) => Array.isArray(plugin) && plugin[0] === "expo-splash-screen"
);
const splashOptions = Array.isArray(splashPlugin) ? splashPlugin[1] : undefined;
if (!splashOptions) {
  fail("The Expo native splash plugin must stay configured.");
}
if (splashOptions.image || splashOptions.dark?.image) {
  fail("Native splash screens must not show a logo; branding belongs to the in-app splash.");
}
const transparentSplashDrawable = "./plugins/splash-transparent.xml";
if (
  splashOptions.android?.drawable?.icon !== transparentSplashDrawable ||
  splashOptions.android?.drawable?.darkIcon !== transparentSplashDrawable
) {
  fail("Android native splash must use a transparent icon drawable before the in-app splash.");
}
const transparentSplashPath = resolveAsset(
  "Transparent Android splash drawable",
  splashOptions.android.drawable.icon
);
if (!fs.readFileSync(transparentSplashPath, "utf8").includes('android:fillColor="#00000000"')) {
  fail("Android native splash drawable must remain fully transparent.");
}
if (!splashOptions?.backgroundColor || !splashOptions?.dark?.backgroundColor) {
  fail("Light and dark native splash screens must define matching brand backgrounds.");
}
if (splashOptions?.backgroundColor !== "#004D91" || splashOptions?.dark?.backgroundColor !== "#004D91") {
  fail("Native splash backgrounds must use the full-screen blue color.");
}
if (config.android?.adaptiveIcon?.backgroundColor !== "#001F3F") {
  fail("Android adaptive icon background must use the full-screen navy color.");
}
if (
  config.androidStatusBar?.backgroundColor !== "#004D91" ||
  config.androidStatusBar?.barStyle !== "light-content"
) {
  fail("Android status bar must match the full-screen blue splash.");
}

const sharedLogoComponent = fs.readFileSync(
  path.resolve(projectRoot, "components/OGLandmarkLogo.tsx"),
  "utf8"
);
const gradientSurface = fs.readFileSync(
  path.resolve(projectRoot, "components/NavyGradientSurface.tsx"),
  "utf8"
);
const gradientPressable = fs.readFileSync(
  path.resolve(projectRoot, "components/NavyGradientPressable.tsx"),
  "utf8"
);
const gradientRegressionCoverage = fs.readFileSync(
  path.resolve(projectRoot, "tests/brand-palette.test.ts"),
  "utf8"
);
if (
  !gradientSurface.includes("colors.splashGradientTop") ||
  !gradientSurface.includes("colors.splashGradientMid") ||
  !gradientSurface.includes("colors.splashGradientBottom") ||
  !gradientSurface.includes("locations={isPrimaryAction ? [0, 0.48, 1] : [0, 0.44, 1]}") ||
  !gradientSurface.includes("colors.authActionStart") ||
  !gradientSurface.includes("expanded.length === 8") ||
  !gradientSurface.includes("alphaHex") ||
  !gradientPressable.includes("NavyGradientSurface") ||
  !gradientRegressionCoverage.includes("every JSX navy fill in app/components") ||
  !gradientRegressionCoverage.includes("hasNavyBackground")
) {
  fail("Navy-filled mobile surfaces need semantic splash-gradient rendering, alpha retention, and source-scan regression coverage.");
}
if (
  !sharedLogoComponent.includes("og-landmark-official-mark-navy.png") ||
  !sharedLogoComponent.includes("og-landmark-official-mark-white.png") ||
  !sharedLogoComponent.includes("withRepeat") ||
  !sharedLogoComponent.includes("1.035")
) {
  fail("The shared app logo must use the official mark in both contrast variants and keep its motion.");
}
const officialNavyMark = resolveAsset(
  "Official navy logo mark",
  "./assets/images/og-landmark-official-mark-navy.png"
);
checkPalette(officialNavyMark, new Set(["001F3F"]), ["001F3F"]);
const officialLightMark = resolveAsset(
  "Official light logo mark",
  "./assets/images/og-landmark-official-mark-white.png"
);
checkPalette(officialLightMark, new Set(["FFFDF7"]), ["FFFDF7"]);
const sharedBrandLockup = fs.readFileSync(
  path.resolve(projectRoot, "components/BrandMark.tsx"),
  "utf8"
);
if (
  !sharedBrandLockup.includes("og-landmark-official-wordmark-navy.png") ||
  !sharedBrandLockup.includes("og-landmark-official-wordmark-white.png")
) {
  fail("The shared brand lockup must use the official wordmark in both contrast variants.");
}
for (const [label, assetPath, color] of [
  ["Official navy wordmark", "./assets/images/og-landmark-official-wordmark-navy.png", "001F3F"],
  ["Official light wordmark", "./assets/images/og-landmark-official-wordmark-white.png", "FFFDF7"],
  ["Official full logo on light", "./assets/images/og-landmark-official-full-navy.png", "001F3F"],
  ["Official full logo on dark", "./assets/images/og-landmark-official-full-white.png", "FFFDF7"],
]) {
  const asset = resolveAsset(label, assetPath);
  checkPalette(asset, new Set([color]), [color]);
}
const startupLayout = fs.readFileSync(
  path.resolve(projectRoot, "app/_layout.tsx"),
  "utf8"
);
const startupSplash = fs.readFileSync(
  path.resolve(projectRoot, "components/StartupSplash.tsx"),
  "utf8"
);
if (
  !/<StartupSplash\s+colors=\{colors\}\s+overlay\s+onSplashReady=\{handleSplashReady\}\s*\/>/.test(startupLayout) ||
  !startupSplash.includes("og-landmark-official-full-white.png") ||
  !startupSplash.includes("colors.splashGradientTop") ||
  !startupSplash.includes("onLayout={handleRootLayout}") ||
  !startupSplash.includes("onLoadEnd={handleLogoLoadEnd}") ||
  /borderRadius|styles\.panel/.test(startupSplash) ||
  /WebView|iframe|requestAnimationFrame|withRepeat|withTiming/.test(startupSplash)
) {
  fail("The in-app startup screen must show the static logo on a full-screen blue gradient.");
}
console.log("✓ Native and in-app splash backgrounds are full-screen blue with a static official white logo.");