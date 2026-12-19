const VIEWBOX_WIDTH = 400;
const VIEWBOX_HEIGHT = 26;
const WAVE_HEIGHT = 18;

function formatCoordinate(value: number) {
  return Number(value.toFixed(2));
}

function createPath(width: number, height: number) {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const horizontalScale = safeWidth / VIEWBOX_WIDTH;
  const waveTop = Math.max(0, safeHeight - WAVE_HEIGHT);
  const waveY = (value: number) =>
    formatCoordinate(waveTop + (value / VIEWBOX_HEIGHT) * WAVE_HEIGHT);
  const x = (value: number) => formatCoordinate(value * horizontalScale);

  return [
    `M 0 ${waveY(8)}`,
    `C ${x(52)} ${waveY(1)} ${x(82)} ${waveY(2)} ${x(132)} ${waveY(9)}`,
    `C ${x(182)} ${waveY(16)} ${x(214)} ${waveY(19)} ${x(264)} ${waveY(11)}`,
    `C ${x(314)} ${waveY(3)} ${x(346)} ${waveY(1)} ${x(400)} ${waveY(8)}`,
    `L ${x(400)} 0 L 0 0 Z`,
  ].join(' ');
}

export function createWaveEdgeMaskPath(height: number) {
  return createPath(VIEWBOX_WIDTH, height);
}

export function createWaveEdgeCssClipPath(width: number, height: number) {
  return `path("${createPath(width, height)}")`;
}
