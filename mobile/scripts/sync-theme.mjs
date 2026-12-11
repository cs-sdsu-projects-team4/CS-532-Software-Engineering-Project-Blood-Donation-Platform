import { readFileSync, writeFileSync } from 'node:fs';
// Android colors use sRGB. Convert the web's OKLCH tokens to that color space.
function color(l, c, h, opacity) {
  const angle = Number(h) * Math.PI / 180;
  const a = Number(c) * Math.cos(angle), b = Number(c) * Math.sin(angle);
  const ll = (Number(l) + .3963377774*a + .2158037573*b) ** 3;
  const mm = (Number(l) - .1055613458*a - .0638541728*b) ** 3;
  const ss = (Number(l) - .0894841775*a - 1.291485548*b) ** 3;
  const channels = [4.0767416621*ll - 3.3077115913*mm + .2309699292*ss, -1.2684380046*ll + 2.6097574011*mm - .3413193965*ss, -.0041960863*ll - .7034186147*mm + 1.707614701*ss].map(v => Math.round(255 * Math.max(0, Math.min(1, v <= .0031308 ? 12.92*v : 1.055*v**(1/2.4)-.055))));
  return `rgba(${channels.join(', ')}, ${opacity ? Number(opacity)/100 : 1})`;
}
const css = readFileSync(new URL('../../web/src/index.css', import.meta.url), 'utf8');
const themes = {};
for (const [name, selector] of [['light', ':root'], ['dark', '.dark']]) {
  const block = css.slice(css.indexOf(`${selector} {`)).split('}')[0];
  themes[name] = Object.fromEntries([...block.matchAll(/--([\w-]+): oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+)%)?\)/g)].map(([, key, l, c, h, alpha]) => [key, color(l,c,h,alpha)]));
}
writeFileSync(new URL('../src/theme.ts', import.meta.url), `// Derived from web/src/index.css; run npm run sync-theme after web token changes.\nexport const themes = ${JSON.stringify(themes, null, 2)} as const;\nexport type ThemeColors = typeof themes.light | typeof themes.dark;\nexport const radii = { sm: 6.375, md: 8.5, lg: 10.625, xl: 14.875 };\n`);
