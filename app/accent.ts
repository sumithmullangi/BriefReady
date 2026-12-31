export const standard = "#E35352";

// Preserve the chosen swatch. Darken only the action shade for white labels and pale surfaces.
export function actionShade(hex: string) {
  let rgb = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
  function luminance() {
    const [r, g, b] = rgb.map(channel => {
      const v = channel / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  while (luminance() > 0.13) rgb = rgb.map(value => Math.floor(value * 0.94));
  return "#" + rgb.map(value => value.toString(16).padStart(2, "0")).join("").toUpperCase();
}
