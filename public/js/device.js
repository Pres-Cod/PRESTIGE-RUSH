// Phones and tablets get a lighter version of the same street: the look stays, the hidden cost goes.
// Add ?graphics=light or ?graphics=high to the address to choose by hand.
const wanted = new URLSearchParams(window.location.search).get('graphics');
export const LIGHT = wanted ? wanted === 'light'
  : /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    || (navigator.maxTouchPoints > 1 && window.matchMedia('(hover: none)').matches)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) // iPads call themselves Macs
    || (navigator.deviceMemory || 8) < 4;

export const SHARPNESS = LIGHT ? 2 : 8;

// Phones do not have the memory for full-size pictures, nor the screen to show them
const shrunk = new WeakMap();
export function forDevice(image, most = 512) {
  const side = Math.max(image.width, image.height);
  if (!LIGHT || side <= most) return image;
  if (shrunk.has(image)) return shrunk.get(image);
  const small = document.createElement('canvas');
  small.width = Math.round((image.width * most) / side);
  small.height = Math.round((image.height * most) / side);
  const ctx = small.getContext('2d', { willReadFrequently: true }); // kept off the graphics chip: far quicker to copy
  ctx.imageSmoothingQuality = 'medium';
  ctx.drawImage(image, 0, 0, small.width, small.height);
  shrunk.set(image, small);
  return small;
}
