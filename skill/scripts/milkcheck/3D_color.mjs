// 3D_color.mjs
// Purpose: color parsing and math: sRGB, OKLCH, Lab, WCAG contrast, CIEDE2000, gradients and shadows.
// Copyright 2026 Malik Baptiste. MIT License.
//
// Color object returned by parseColor: { r, g, b, alpha }.
//   r, g, b are sRGB channels on a 0 to 255 scale (floats, clipped into gamut); alpha is 0 to 1.
// toOklch(c) returns { l, c, h, alpha } with l 0..1, c about 0..0.4, h in degrees 0..360 (0 when c is tiny).
// toLab(c) returns { l, a, b, alpha } in CIELAB with a D50 white point (the CSS lab() space).
// deltaE2000(a, b) accepts parsed colors or Lab objects ({ l, a, b }).
// hueBand(c) returns one of: neutral, red, orange, yellow, green, teal, blue, violet, magenta.
//   Bands use the OKLCH hue angle: red 350..45, orange 45..80, yellow 80..115, green 115..165,
//   teal 165..205, blue 205..265, violet 265..305, magenta 305..350. Chroma under 0.03 is neutral.

const NAMED_SOURCE =
  'aliceblue:f0f8ff,antiquewhite:faebd7,aqua:00ffff,aquamarine:7fffd4,azure:f0ffff,beige:f5f5dc,bisque:ffe4c4,' +
  'black:000000,blanchedalmond:ffebcd,blue:0000ff,blueviolet:8a2be2,brown:a52a2a,burlywood:deb887,' +
  'cadetblue:5f9ea0,chartreuse:7fff00,chocolate:d2691e,coral:ff7f50,cornflowerblue:6495ed,cornsilk:fff8dc,' +
  'crimson:dc143c,cyan:00ffff,darkblue:00008b,darkcyan:008b8b,darkgoldenrod:b8860b,darkgray:a9a9a9,' +
  'darkgreen:006400,darkgrey:a9a9a9,darkkhaki:bdb76b,darkmagenta:8b008b,darkolivegreen:556b2f,' +
  'darkorange:ff8c00,darkorchid:9932cc,darkred:8b0000,darksalmon:e9967a,darkseagreen:8fbc8f,' +
  'darkslateblue:483d8b,darkslategray:2f4f4f,darkslategrey:2f4f4f,darkturquoise:00ced1,darkviolet:9400d3,' +
  'deeppink:ff1493,deepskyblue:00bfff,dimgray:696969,dimgrey:696969,dodgerblue:1e90ff,firebrick:b22222,' +
  'floralwhite:fffaf0,forestgreen:228b22,fuchsia:ff00ff,gainsboro:dcdcdc,ghostwhite:f8f8ff,gold:ffd700,' +
  'goldenrod:daa520,gray:808080,green:008000,greenyellow:adff2f,grey:808080,honeydew:f0fff0,hotpink:ff69b4,' +
  'indianred:cd5c5c,indigo:4b0082,ivory:fffff0,khaki:f0e68c,lavender:e6e6fa,lavenderblush:fff0f5,' +
  'lawngreen:7cfc00,lemonchiffon:fffacd,lightblue:add8e6,lightcoral:f08080,lightcyan:e0ffff,' +
  'lightgoldenrodyellow:fafad2,lightgray:d3d3d3,lightgreen:90ee90,lightgrey:d3d3d3,lightpink:ffb6c1,' +
  'lightsalmon:ffa07a,lightseagreen:20b2aa,lightskyblue:87cefa,lightslategray:778899,lightslategrey:778899,' +
  'lightsteelblue:b0c4de,lightyellow:ffffe0,lime:00ff00,limegreen:32cd32,linen:faf0e6,magenta:ff00ff,' +
  'maroon:800000,mediumaquamarine:66cdaa,mediumblue:0000cd,mediumorchid:ba55d3,mediumpurple:9370db,' +
  'mediumseagreen:3cb371,mediumslateblue:7b68ee,mediumspringgreen:00fa9a,mediumturquoise:48d1cc,' +
  'mediumvioletred:c71585,midnightblue:191970,mintcream:f5fffa,mistyrose:ffe4e1,moccasin:ffe4b5,' +
  'navajowhite:ffdead,navy:000080,oldlace:fdf5e6,olive:808000,olivedrab:6b8e23,orange:ffa500,' +
  'orangered:ff4500,orchid:da70d6,palegoldenrod:eee8aa,palegreen:98fb98,paleturquoise:afeeee,' +
  'palevioletred:db7093,papayawhip:ffefd5,peachpuff:ffdab9,peru:cd853f,pink:ffc0cb,plum:dda0dd,' +
  'powderblue:b0e0e6,purple:800080,rebeccapurple:663399,red:ff0000,rosybrown:bc8f8f,royalblue:4169e1,' +
  'saddlebrown:8b4513,salmon:fa8072,sandybrown:f4a460,seagreen:2e8b57,seashell:fff5ee,sienna:a0522d,' +
  'silver:c0c0c0,skyblue:87ceeb,slateblue:6a5acd,slategray:708090,slategrey:708090,snow:fffafa,' +
  'springgreen:00ff7f,steelblue:4682b4,tan:d2b48c,teal:008080,thistle:d8bfd8,tomato:ff6347,' +
  'turquoise:40e0d0,violet:ee82ee,wheat:f5deb3,white:ffffff,whitesmoke:f5f5f5,yellow:ffff00,' +
  'yellowgreen:9acd32';

export const NAMED_COLORS = new Map(
  NAMED_SOURCE.split(',').map((pair) => {
    const [name, hex] = pair.split(':');
    return [name, [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)]];
  }),
);

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

// ---------- transfer functions and spaces ----------

function srgbToLinear(v) {
  const x = v / 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

function linearToSrgb(x) {
  const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  return v * 255;
}

function makeColor(r, g, b, alpha = 1) {
  return {
    r: clamp(r, 0, 255),
    g: clamp(g, 0, 255),
    b: clamp(b, 0, 255),
    alpha: clamp(Number.isFinite(alpha) ? alpha : 1, 0, 1),
  };
}

function linearToColor(lr, lg, lb, alpha) {
  return makeColor(linearToSrgb(clamp(lr, 0, 1)), linearToSrgb(clamp(lg, 0, 1)), linearToSrgb(clamp(lb, 0, 1)), alpha);
}

function oklabToColor(L, a, b, alpha) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  return linearToColor(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    alpha,
  );
}

const D50 = [0.96422, 1, 0.82521];
const LAB_EPS = 216 / 24389;
const LAB_KAPPA = 24389 / 27;

function labToColor(L, a, b, alpha) {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const fx3 = fx ** 3;
  const fz3 = fz ** 3;
  const xr = fx3 > LAB_EPS ? fx3 : (116 * fx - 16) / LAB_KAPPA;
  const yr = L > LAB_KAPPA * LAB_EPS ? fy ** 3 : L / LAB_KAPPA;
  const zr = fz3 > LAB_EPS ? fz3 : (116 * fz - 16) / LAB_KAPPA;
  const X = xr * D50[0];
  const Y = yr * D50[1];
  const Z = zr * D50[2];
  return linearToColor(
    3.1338561 * X - 1.6168667 * Y - 0.4906146 * Z,
    -0.9787684 * X + 1.9161415 * Y + 0.033454 * Z,
    0.0719453 * X - 0.2289914 * Y + 1.4052427 * Z,
    alpha,
  );
}

function hslToColor(h, s, l, alpha) {
  const hh = (((h % 360) + 360) % 360) / 360;
  const f = (n) => {
    const k = (n + hh * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return makeColor(f(0) * 255, f(8) * 255, f(4) * 255, alpha);
}

function hwbToColor(h, w, bl, alpha) {
  if (w + bl >= 1) {
    const g = (w / (w + bl)) * 255;
    return makeColor(g, g, g, alpha);
  }
  const base = hslToColor(h, 1, 0.5, 1);
  const k = 1 - w - bl;
  return makeColor((base.r / 255 * k + w) * 255, (base.g / 255 * k + w) * 255, (base.b / 255 * k + w) * 255, alpha);
}

// ---------- parsing ----------

function splitTop(text, sep) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === sep && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

// Number or percent or none. pctScale is what 100% means. Returns null when invalid.
function num(tok, pctScale = 1) {
  if (tok === undefined) return null;
  const t = tok.trim().toLowerCase();
  if (t === 'none') return 0;
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%?)$/.exec(t);
  if (!m) return null;
  const v = parseFloat(m[1]);
  return m[2] ? (v / 100) * pctScale : v;
}

function hueNum(tok) {
  if (tok === undefined) return null;
  const t = tok.trim().toLowerCase();
  if (t === 'none') return 0;
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(deg|grad|rad|turn)?$/.exec(t);
  if (!m) return null;
  const v = parseFloat(m[1]);
  switch (m[2]) {
    case 'grad': return v * 0.9;
    case 'rad': return deg(v);
    case 'turn': return v * 360;
    default: return v;
  }
}

function parseAlpha(tok) {
  if (tok === undefined) return 1;
  const v = num(tok, 1);
  return v === null ? null : clamp(v, 0, 1);
}

// Splits "a b c / d" or "a, b, c, d" into channel tokens plus an alpha token.
function functionArgs(inner) {
  const s = inner.trim();
  if (s.includes(',')) {
    const parts = s.split(',').map((x) => x.trim());
    return { ch: parts.slice(0, 3), alpha: parts[3] };
  }
  const [main, alpha] = s.split('/').map((x) => x.trim());
  return { ch: main.split(/\s+/), alpha };
}

export function parseColor(text) {
  if (text === null || text === undefined) return null;
  const s = String(text).trim().toLowerCase();
  if (!s || s === 'currentcolor' || s === 'inherit' || s === 'initial' || s === 'unset') return null;
  if (s === 'transparent') return { r: 0, g: 0, b: 0, alpha: 0 };
  if (s[0] === '#') {
    const h = s.slice(1);
    if (!/^[0-9a-f]+$/.test(h)) return null;
    if (h.length === 3 || h.length === 4) {
      const v = [...h].map((c) => parseInt(c + c, 16));
      return makeColor(v[0], v[1], v[2], h.length === 4 ? v[3] / 255 : 1);
    }
    if (h.length === 6 || h.length === 8) {
      const v = [0, 2, 4, 6].map((i) => (i < h.length ? parseInt(h.slice(i, i + 2), 16) : 255));
      return makeColor(v[0], v[1], v[2], h.length === 8 ? v[3] / 255 : 1);
    }
    return null;
  }
  const fn = /^([a-z]+)\(\s*([\s\S]*)\)$/.exec(s);
  if (fn) return parseFunctional(fn[1], fn[2]);
  if (NAMED_COLORS.has(s)) {
    const [r, g, b] = NAMED_COLORS.get(s);
    return makeColor(r, g, b, 1);
  }
  return null;
}

function parseFunctional(name, inner) {
  const { ch, alpha: aTok } = functionArgs(inner);
  if (ch.length !== 3) return null;
  const alpha = parseAlpha(aTok);
  if (alpha === null) return null;
  switch (name) {
    case 'rgb':
    case 'rgba': {
      const v = ch.map((t) => num(t, 255));
      if (v.some((x) => x === null)) return null;
      return makeColor(v[0], v[1], v[2], alpha);
    }
    case 'hsl':
    case 'hsla': {
      const h = hueNum(ch[0]);
      const sat = num(ch[1], 1);
      const lig = num(ch[2], 1);
      if (h === null || sat === null || lig === null) return null;
      return hslToColor(h, clamp(sat, 0, 1), clamp(lig, 0, 1), alpha);
    }
    case 'hwb': {
      const h = hueNum(ch[0]);
      const w = num(ch[1], 1);
      const bl = num(ch[2], 1);
      if (h === null || w === null || bl === null) return null;
      return hwbToColor(h, clamp(w, 0, 1), clamp(bl, 0, 1), alpha);
    }
    case 'oklch': {
      const L = num(ch[0], 1);
      const C = num(ch[1], 0.4);
      const h = hueNum(ch[2]);
      if (L === null || C === null || h === null) return null;
      return oklabToColor(clamp(L, 0, 1), C * Math.cos(rad(h)), C * Math.sin(rad(h)), alpha);
    }
    case 'oklab': {
      const L = num(ch[0], 1);
      const a = num(ch[1], 0.4);
      const b = num(ch[2], 0.4);
      if (L === null || a === null || b === null) return null;
      return oklabToColor(clamp(L, 0, 1), a, b, alpha);
    }
    case 'lab': {
      const L = num(ch[0], 100);
      const a = num(ch[1], 125);
      const b = num(ch[2], 125);
      if (L === null || a === null || b === null) return null;
      return labToColor(clamp(L, 0, 100), a, b, alpha);
    }
    case 'lch': {
      const L = num(ch[0], 100);
      const C = num(ch[1], 150);
      const h = hueNum(ch[2]);
      if (L === null || C === null || h === null) return null;
      return labToColor(clamp(L, 0, 100), C * Math.cos(rad(h)), C * Math.sin(rad(h)), alpha);
    }
    default:
      return null;
  }
}

export function toHex(c) {
  if (!c) return null;
  const h = (v) => Math.round(v).toString(16).padStart(2, '0');
  return '#' + h(c.r) + h(c.g) + h(c.b) + (c.alpha < 1 ? h(c.alpha * 255) : '');
}

// ---------- conversions ----------

function linearRgb(c) {
  return [srgbToLinear(c.r), srgbToLinear(c.g), srgbToLinear(c.b)];
}

export function toOklch(c) {
  const [r, g, b] = linearRgb(c);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(A, B);
  let h = C < 1e-4 ? 0 : deg(Math.atan2(B, A));
  if (h < 0) h += 360;
  return { l: L, c: C, h, alpha: c.alpha ?? 1 };
}

export function toLab(c) {
  const [r, g, b] = linearRgb(c);
  const X = (0.4360747 * r + 0.3850649 * g + 0.1430804 * b) / D50[0];
  const Y = (0.2225045 * r + 0.7168786 * g + 0.0606169 * b) / D50[1];
  const Z = (0.0139322 * r + 0.0971045 * g + 0.7141733 * b) / D50[2];
  const f = (t) => (t > LAB_EPS ? Math.cbrt(t) : (LAB_KAPPA * t + 16) / 116);
  const fx = f(X);
  const fy = f(Y);
  const fz = f(Z);
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz), alpha: c.alpha ?? 1 };
}

export function relLuminance(c) {
  const [r, g, b] = linearRgb(c);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Composites c over a solid backdrop (default white). Both are parsed colors.
function over(c, backdrop) {
  const a = c.alpha ?? 1;
  if (a >= 1) return { r: c.r, g: c.g, b: c.b, alpha: 1 };
  const bd = backdrop || { r: 255, g: 255, b: 255, alpha: 1 };
  const ba = bd.alpha ?? 1;
  const outA = a + ba * (1 - a);
  if (outA <= 0) return { r: 0, g: 0, b: 0, alpha: 0 };
  const mix = (x, y) => (x * a + y * ba * (1 - a)) / outA;
  return { r: mix(c.r, bd.r), g: mix(c.g, bd.g), b: mix(c.b, bd.b), alpha: outA };
}

// WCAG contrast ratio, 1 to 21. A translucent background is composited on white first,
// then a translucent foreground is composited on that background.
export function contrast(fg, bg) {
  const back = over(bg, { r: 255, g: 255, b: 255, alpha: 1 });
  const front = over(fg, back);
  const l1 = relLuminance(front);
  const l2 = relLuminance(back);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

// CIEDE2000 (Sharma, Wu, Dalal 2005). Inputs: parsed colors or Lab objects { l, a, b }.
export function deltaE2000(x, y) {
  const lab = (v) => (v && 'a' in v && 'l' in v && !('r' in v) ? v : toLab(v));
  const c1 = lab(x);
  const c2 = lab(y);
  const L1 = c1.l, a1 = c1.a, b1 = c1.b;
  const L2 = c2.l, a2 = c2.a, b2 = c2.b;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cbar ** 7 / (Cbar ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const hp = (b, a) => {
    if (b === 0 && a === 0) return 0;
    const h = deg(Math.atan2(b, a));
    return h < 0 ? h + 360 : h;
  };
  const h1p = hp(b1, a1p);
  const h2p = hp(b2, a2p);
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2));
  const Lbp = (L1 + L2) / 2;
  const Cbp = (C1p + C2p) / 2;
  let hbp;
  if (C1p * C2p === 0) hbp = h1p + h2p;
  else if (Math.abs(h1p - h2p) <= 180) hbp = (h1p + h2p) / 2;
  else hbp = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
  const T =
    1 -
    0.17 * Math.cos(rad(hbp - 30)) +
    0.24 * Math.cos(rad(2 * hbp)) +
    0.32 * Math.cos(rad(3 * hbp + 6)) -
    0.2 * Math.cos(rad(4 * hbp - 63));
  const dTheta = 30 * Math.exp(-(((hbp - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lbp - 50) ** 2) / Math.sqrt(20 + (Lbp - 50) ** 2);
  const Sc = 1 + 0.045 * Cbp;
  const Sh = 1 + 0.015 * Cbp * T;
  const Rt = -Math.sin(rad(2 * dTheta)) * Rc;
  const tl = dLp / Sl;
  const tc = dCp / Sc;
  const th = dHp / Sh;
  return Math.sqrt(tl * tl + tc * tc + th * th + Rt * tc * th);
}

export function isChromatic(c, min = 0.06) {
  if (!c) return false;
  return toOklch(c).c >= min;
}

export function hueBand(c) {
  if (!c) return 'neutral';
  const o = toOklch(c);
  if (o.c < 0.03) return 'neutral';
  const h = o.h;
  if (h >= 350 || h < 45) return 'red';
  if (h < 80) return 'orange';
  if (h < 115) return 'yellow';
  if (h < 165) return 'green';
  if (h < 205) return 'teal';
  if (h < 265) return 'blue';
  if (h < 305) return 'violet';
  return 'magenta';
}

// ---------- finding colors in text ----------

const NAMED_ALT = [...NAMED_COLORS.keys()].sort((a, b) => b.length - a.length).join('|');
const COLOR_TOKEN = new RegExp(
  '#[0-9a-fA-F]{3,8}(?![0-9a-zA-Z])' +
    '|\\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\\(' +
    '|(?<![\\w#.-])(?:' + NAMED_ALT + '|transparent)(?![\\w(-])',
  'gi',
);

// Returns [{ text, color, index }] in order of appearance. Named colors need word boundaries and
// are skipped when part of a custom property or identifier (for example "--red" or "red-hat").
export function extractColors(text) {
  const src = String(text ?? '');
  const out = [];
  COLOR_TOKEN.lastIndex = 0;
  let m;
  while ((m = COLOR_TOKEN.exec(src))) {
    let tok = m[0];
    if (tok.endsWith('(')) {
      let depth = 1;
      let i = m.index + tok.length;
      while (i < src.length && depth > 0) {
        if (src[i] === '(') depth++;
        else if (src[i] === ')') depth--;
        i++;
      }
      if (depth !== 0) continue;
      tok = src.slice(m.index, i);
      COLOR_TOKEN.lastIndex = i;
    }
    const color = parseColor(tok);
    if (color) out.push({ text: tok, color, index: m.index });
  }
  return out;
}

// ---------- gradients ----------

const GRADIENT_RE = /^(repeating-)?(linear|radial|conic)-gradient\(([\s\S]*)\)$/i;

// Returns { type, repeating, config, angle, direction, stops:[{ text, color, position }], raw } or null.
// angle is degrees for linear and conic when given as an angle; direction holds "to right" style text.
export function parseGradient(text) {
  const raw = String(text ?? '').trim();
  const m = GRADIENT_RE.exec(raw);
  if (!m) return null;
  const parts = splitTop(m[3], ',').map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  const type = m[2].toLowerCase();
  const first = parts[0];
  const isConfig =
    !parseColorStart(first) &&
    (/^(to\s|[+-]?[\d.]+(deg|grad|rad|turn)\b|from\s|at\s|in\s|circle|ellipse|closest|farthest|[+-]?[\d.]+(px|%|em|rem)\s)/i.test(first));
  const config = isConfig ? first : '';
  const stopParts = isConfig ? parts.slice(1) : parts;
  let angle = null;
  let direction = null;
  const am = /([+-]?[\d.]+)(deg|grad|rad|turn)\b/i.exec(config);
  if (am) angle = hueNum(am[1] + am[2].toLowerCase());
  const dm = /\bto\s+([a-z\s]+?)(?=$|\bin\b)/i.exec(config);
  if (dm) direction = 'to ' + dm[1].trim().toLowerCase();
  if (type === 'linear' && angle === null && direction === null) angle = 180;
  const stops = [];
  for (const p of stopParts) {
    const colors = extractColors(p);
    if (!colors.length) continue;
    const c = colors[0];
    const rest = (p.slice(0, c.index) + ' ' + p.slice(c.index + c.text.length)).trim();
    const positions = rest ? rest.split(/\s+/) : [];
    if (!positions.length) stops.push({ text: c.text, color: c.color, position: null });
    else for (const pos of positions) stops.push({ text: c.text, color: c.color, position: pos });
  }
  return { type, repeating: Boolean(m[1]), config, angle, direction, stops, raw };
}

function parseColorStart(s) {
  const t = extractColors(s);
  return t.length > 0 && t[0].index === 0;
}

// ---------- shadows ----------

function shadowLength(tok) {
  const t = tok.trim().toLowerCase();
  if (t === '0') return 0;
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|rem|em|pt)?$/.exec(t);
  if (!m) return null;
  const v = parseFloat(m[1]);
  if (!m[2]) return v === 0 ? 0 : null;
  if (m[2] === 'rem' || m[2] === 'em') return v * 16;
  if (m[2] === 'pt') return (v * 4) / 3;
  return v;
}

// Returns [{ inset, x, y, blur, spread, color, colorText, raw }]. Lengths are px; missing blur and spread are 0.
// Entries whose lengths cannot be read (for example var()) get null lengths.
export function parseShadow(text) {
  const raw = String(text ?? '').trim();
  if (!raw || /^none$/i.test(raw)) return [];
  const out = [];
  for (const part of splitTop(raw, ',')) {
    let rest = part.trim();
    if (!rest) continue;
    const inset = /(^|\s)inset(\s|$)/i.test(rest);
    rest = rest.replace(/(^|\s)inset(?=\s|$)/i, ' ');
    const colors = extractColors(rest);
    let color = null;
    let colorText = null;
    if (colors.length) {
      color = colors[0].color;
      colorText = colors[0].text;
      rest = rest.slice(0, colors[0].index) + ' ' + rest.slice(colors[0].index + colors[0].text.length);
    }
    const toks = rest.trim().split(/\s+/).filter(Boolean);
    const lens = toks.map(shadowLength);
    const ok = lens.length >= 2 && lens.length <= 4 && lens.every((v) => v !== null);
    out.push({
      inset,
      x: ok ? lens[0] : null,
      y: ok ? lens[1] : null,
      blur: ok ? (lens[2] ?? 0) : null,
      spread: ok ? (lens[3] ?? 0) : null,
      color,
      colorText,
      raw: part.trim(),
    });
  }
  return out;
}
