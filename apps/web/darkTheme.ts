import type { Container, Declaration, Plugin, Rule } from 'postcss';

/**
 * Build-time dark theme.
 *
 * After every rule that paints with a literal colour, a copy scoped to `html.dark` is inserted with the
 * colour turned dark: light surfaces and borders become deep teal (keeping their hue when tinted), dark
 * text becomes light, and saturated mid-tones such as buttons and accents stay as they are. The copy is
 * prefixed with `:where(html.dark)`, so it has the same specificity as the original and sits right after
 * it: the cascade behaves exactly as in the light theme. Custom properties are left alone; the palettes
 * they hold are set by hand in `src/dark.css`.
 */

type Rgba = [number, number, number, number];
type Hsla = [number, number, number, number];

const textProps = new Set(['color', 'fill', 'stroke', 'caret-color', '-webkit-text-fill-color', 'text-decoration-color']);
const surfaceProp = /^(background|background-color|background-image|border|border-(top|right|bottom|left|block|inline)(-(start|end))?(-color)?|border-color|outline|outline-color|box-shadow|column-rule|column-rule-color)$/;
const colour = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b/g;

function parse(text: string): Rgba | null {
  const t = text.toLowerCase();
  if (t === 'white') return [255, 255, 255, 1];
  if (t === 'black') return [0, 0, 0, 1];
  if (t.startsWith('#')) {
    let hex = t.slice(1);
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join('');
    if (hex.length !== 6 && hex.length !== 8) return null;
    const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), hex.length === 8 ? n(6) / 255 : 1];
  }
  const parts = t
    .slice(t.indexOf('(') + 1, -1)
    .split(/[\s,/]+/)
    .filter(Boolean);
  if (parts.length < 3 || parts.slice(0, 3).some((p) => p.endsWith('%') || Number.isNaN(Number(p)))) return null;
  const alpha = parts[3] === undefined ? 1 : parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : Number(parts[3]);
  return [Number(parts[0]), Number(parts[1]), Number(parts[2]), alpha];
}

function toHsl([r, g, b, a]: Rgba): Hsla {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l, a];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, s, l, a];
}

function format([h, s, l, a]: Hsla) {
  const k = (n: number) => (n + h / 30) % 12;
  const m = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - m * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  const [r, g, b] = [f(0), f(8), f(4)];
  if (a < 1) return `rgba(${r}, ${g}, ${b}, ${Math.round(a * 1000) / 1000})`;
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Light backgrounds and borders become dark surfaces; anything darker than that is kept. */
function surface(c: Rgba) {
  const [h, s, l, a] = toHsl(c);
  if (l < 0.7) return null;
  // Near-whites have a high HSL saturation but no visible colour: judge them by chroma instead.
  const neutral = (Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2])) / 255 < 0.07;
  return format([neutral ? 192 : h, neutral ? 0.24 : Math.min(s, 0.6) * 0.45, 0.13 + (1 - l) * 0.55, a]);
}

/** Dark text becomes light, keeping its hue so coloured labels stay recognisable. */
function text(c: Rgba) {
  const [h, s, l, a] = toHsl(c);
  if (l > 0.55) return null;
  return format([h, Math.min(s, 0.75), 0.95 - l * 0.7, a]);
}

function convert(value: string, map: (c: Rgba) => string | null) {
  let changed = false;
  const next = value.replace(colour, (match) => {
    const rgba = parse(match);
    const out = rgba && map(rgba);
    if (!out) return match;
    changed = true;
    return out;
  });
  return changed ? next : null;
}

function scoped(selector: string) {
  const s = selector.trim();
  if (/^html\b/.test(s)) return s.replace(/^html/, 'html.dark');
  if (s.startsWith(':root')) return s.replace(':root', ':root.dark');
  return ':where(html.dark) ' + s;
}

function skipped(rule: Rule) {
  if (rule.selector.includes('.dark') || rule.selector.includes('dark-keep')) return true;
  for (let p: Container | undefined = rule.parent; p; p = p.parent as Container | undefined) {
    if (p.type === 'atrule' && 'name' in p && /keyframes|layer/.test(String(p.name))) return true;
  }
  return false;
}

export function darkTheme(): Plugin {
  return {
    postcssPlugin: 'hanlearn-dark-theme',
    OnceExit(root) {
      root.walkRules((rule) => {
        if (skipped(rule)) return;
        const decls: Declaration[] = [];
        rule.each((node) => {
          if (node.type !== 'decl' || node.prop.startsWith('--') || node.value.includes('url(')) return;
          const prop = node.prop.toLowerCase();
          const map = textProps.has(prop) ? text : surfaceProp.test(prop) ? surface : null;
          const value = map && convert(node.value, map);
          if (value) decls.push(node.clone({ value }));
        });
        if (!decls.length) return;
        const copy = rule.clone({ selectors: rule.selectors.map(scoped) });
        copy.removeAll();
        copy.append(decls);
        rule.after(copy);
      });
    },
  };
}
