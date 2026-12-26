export function normalizePhoneInput(value: string): string {
  return value.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (digit) => {
    const codePoint = digit.charCodeAt(0);
    const zeroCodePoint = codePoint >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(codePoint - zeroCodePoint);
  });
}
