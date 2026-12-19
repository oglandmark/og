(() => {
  const navyLogo = "/og-landmark-official-mark-navy.png";
  const lightLogo = "/og-landmark-official-mark-white.png";
  const navyWordmark = "/og-landmark-official-wordmark-navy.png";
  const lightWordmark = "/og-landmark-official-wordmark-white.png";
  const legacyLogoPaths = new Set([
    "/og-logo.png",
    "/og-logo-official.png",
    "/og-logo-official-white.png",
    "/images/logo.png",
    "/images/og-logo.png",
    "/og-landmark-logo-v20261106.png",
    "/og-landmark-logo.png",
    "/og-landmark-logo-white.png",
    "/assets/IMG_0329_1784919532811-CnY08-QX.PNG",
  ]);

  const relativeLuminance = (red, green, blue) => {
    const linear = [red, green, blue].map((channel) => {
      const value = channel / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };

  const isDarkSurface = (element) => {
    let parent = element.parentElement;
    while (parent) {
      const color = getComputedStyle(parent).backgroundColor;
      const channels = color.match(/[\d.]+/g);
      if (channels && channels.length >= 3 && Number(channels[3] ?? 1) > 0.02) {
        const luminance = relativeLuminance(
          Number(channels[0]),
          Number(channels[1]),
          Number(channels[2]),
        );
        return luminance < 0.24;
      }
      parent = parent.parentElement;
    }
    return false;
  };

  const logoForSurface = (image) => {
    if (image.closest("#root aside, #root .relative.text-center")) return lightLogo;
    return isDarkSurface(image) ? lightLogo : navyLogo;
  };

  const replaceOfficialWordmarks = () => {
    const logoContext = /premium real estate|admin portal|agent portal|seller portal|buyer portal|user portal|admin panel|my listings/i;
    document.querySelectorAll("#root span, #root p, #root h1, #root h2, #root div").forEach((element) => {
      if (element.children.length > 0 || element.textContent.trim() !== "OG Landmark") return;
      if (!logoContext.test(element.parentElement?.textContent || "")) return;
      if (element.closest("#root aside") || element.matches("#root h1.text-3xl.tracking-wide")) return;

      const fontSize = Number.parseFloat(getComputedStyle(element).fontSize) || 14;
      const height = Math.max(10, Math.min(17, fontSize * 0.75));
      element.dataset.ogOfficialWordmark = "true";
      element.setAttribute("aria-label", "OG Landmark");
      Object.assign(element.style, {
        display: "inline-block",
        width: `${height * (1079 / 119)}px`,
        height: `${height}px`,
        flexShrink: "0",
        overflow: "hidden",
        color: "transparent",
        fontSize: "0",
        lineHeight: "0",
        textShadow: "none",
        verticalAlign: "middle",
        backgroundImage: `url("${isDarkSurface(element) ? lightWordmark : navyWordmark}")`,
        backgroundPosition: "left center",
        backgroundSize: "contain",
        backgroundRepeat: "no-repeat",
      });
    });
  };

  const replaceLegacyLogo = () => {
    document.querySelectorAll("img").forEach((image) => {
      const imageSrc = image.getAttribute("src") || "";
      if (!imageSrc) {
        return;
      }
      const imagePath = new URL(imageSrc, window.location.href).pathname;
      const currentLogoPath = image.dataset.ogLegacyLogo;
      if (legacyLogoPaths.has(imagePath)) image.dataset.ogLegacyLogo = imagePath;
      else if (
        !currentLogoPath ||
        ![navyLogo, lightLogo].includes(imagePath)
      ) {
        return;
      }
      const desiredPath = logoForSurface(image);
      if (imagePath !== desiredPath) image.src = desiredPath;
    });
  };

  const refreshBranding = () => {
    replaceLegacyLogo();
    replaceOfficialWordmarks();
  };
  const observer = new MutationObserver(refreshBranding);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src", "class"],
  });
  refreshBranding();
  window.addEventListener("load", refreshBranding, { once: true });
})();
