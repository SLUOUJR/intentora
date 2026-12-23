const SAFE_FONT = /^[\p{L}\p{N} _-]{1,60}$/u;
const SYSTEM_FONTS = new Set(['system-ui', 'sans-serif', 'serif', 'monospace', 'arial', 'helvetica', 'georgia', 'times new roman', 'segoe ui', 'tahoma', 'courier new', 'verdana']);

// Offered while typing; any other Google Fonts name works too.
export const SUGGESTED_FONTS = ['Readex Pro', 'IBM Plex Sans Arabic', 'Cairo', 'Tajawal', 'Almarai', 'Noto Kufi Arabic', 'El Messiri', 'Changa', 'Reem Kufi', 'Amiri', 'Inter', 'Manrope', 'Space Grotesk', 'Playfair Display'];

export function isSafeFont(font: string): boolean {
  return SAFE_FONT.test(font);
}

export function siteFontsUrl(fonts: readonly string[]): string | null {
  const families = [...new Set(fonts.map((font) => font.trim()))].filter((font) => isSafeFont(font) && !SYSTEM_FONTS.has(font.toLowerCase()));
  if (families.length === 0) return null;
  const query = families.map((font) => `family=${encodeURIComponent(font).replace(/%20/g, '+')}:wght@400;500;600;700;800`).join('&');
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}
