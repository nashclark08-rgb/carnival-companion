// Colour helpers for club branding. Any club colour is turned into a set of
// theme tokens that keep text readable (WCAG AA, 4.5:1).

type RGB = [number, number, number];

function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: RGB): string {
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Black or white, whichever reads better on this background. */
export function textOn(bg: string): string {
  return contrast(bg, "#111111") >= contrast(bg, "#FFFFFF") ? "#111111" : "#FFFFFF";
}

/** Darken a colour until it reads on white at 4.5:1 (for links and text). */
export function inkOnWhite(hex: string): string {
  let rgb = hexToRgb(hex);
  for (let i = 0; i < 40 && contrast(rgbToHex(rgb), "#FFFFFF") < 4.5; i++) {
    rgb = rgb.map((v) => v * 0.93) as RGB;
  }
  return rgbToHex(rgb);
}

/** A pale tint for backgrounds (10% colour on white). */
export function tint(hex: string, amount = 0.12): string {
  return rgbToHex(hexToRgb(hex).map((v) => 255 - (255 - v) * amount) as RGB);
}

export function themeVars(primary: string, accent: string): Record<string, string> {
  return {
    "--color-brand": primary,
    "--color-on-brand": textOn(primary),
    "--color-accent": accent,
    "--color-on-accent": textOn(accent),
    "--color-accent-ink": inkOnWhite(accent),
    "--color-accent-soft": tint(accent, 0.18),
  };
}
