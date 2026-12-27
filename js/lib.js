// Loads a pinned Three.js build, with a second CDN as a fallback.
export const THREE_VERSION = '0.160.0';
const URLS = [
  `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.js`,
  `https://unpkg.com/three@${THREE_VERSION}/build/three.module.js`
];
let lib = null;
for (const url of URLS) {
  try { lib = await import(url); break; } catch (e) { console.warn('Three.js failed from', url, e); }
}
if (!lib) {
  const el = document.getElementById('loading');
  if (el) el.textContent = 'Could not download the 3D library. Check your internet connection and reload.';
  throw new Error('Three.js unavailable');
}
export const THREE = lib;
