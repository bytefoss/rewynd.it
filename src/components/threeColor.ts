import * as THREE from 'three';

let swatch: CanvasRenderingContext2D | null = null;

/** Resolves a theme colour variable (the theme uses oklch, which three can't parse) to sRGB by painting one pixel. */
export function readCssColor(name: string) {
  swatch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  swatch.clearRect(0, 0, 1, 1);
  swatch.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888';
  swatch.fillRect(0, 0, 1, 1);
  const [r, g, b] = swatch.getImageData(0, 0, 1, 1).data;
  return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
}
