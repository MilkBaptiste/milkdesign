// 4E_measure.js
// Purpose: browser snippet that measures a built page: sideways overflow, hero above the fold, small tap targets, real text contrast.
// Copyright 2026 Malik Baptiste. MIT License.
//
// How to use: paste the whole file into a browser console, or hand it to any browser tool that evaluates JavaScript,
// at widths 320, 390 and 1440. The last expression is the result, a plain object that can be turned into JSON.
// Save the three results as 1C_measure.json in the project design folder. This file never runs inside the checker and never blocks anything.
// Contrast uses computed colors over the computed background chain. Solid colors only: a gradient or an image
// behind the text is reported with ratio "unknown".
(function () {
  var MAX_ITEMS = 50;
  var all = Array.prototype.slice.call(document.querySelectorAll('*'));

  function lower(s) { return String(s || '').toLowerCase(); }
  function styleOf(el) { return window.getComputedStyle(el) || {}; }
  function rectOf(el) {
    var r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
  }

  function isShown(el) {
    var cs = styleOf(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    var r = rectOf(el);
    return r.width > 0 && r.height > 0;
  }

  function selectorOf(el) {
    var s = lower(el.tagName);
    if (el.id) return s + '#' + el.id;
    var cls = String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '').split(/\s+/).filter(Boolean).slice(0, 2);
    return cls.length ? s + '.' + cls.join('.') : s;
  }

  function attr(el, name) { return el.getAttribute ? el.getAttribute(name) : null; }

  function inFold(el) {
    var r = rectOf(el);
    return r.width > 0 && r.height > 0 && r.top < window.innerHeight && r.bottom > 0;
  }

  // ---- color helpers (rgb, rgba and color(srgb ...) only; anything else counts as unknown)
  function parseRGB(text) {
    var t = String(text || '').trim();
    var m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,\/]\s*([\d.]+%?))?\s*\)$/i.exec(t);
    if (m) {
      var a = m[4] === undefined ? 1 : (m[4].slice(-1) === '%' ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
      return { r: +m[1], g: +m[2], b: +m[3], a: a };
    }
    m = /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i.exec(t);
    if (m) {
      var a2 = m[4] === undefined ? 1 : (m[4].slice(-1) === '%' ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
      return { r: +m[1] * 255, g: +m[2] * 255, b: +m[3] * 255, a: a2 };
    }
    if (lower(t) === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    return null;
  }

  function lin(v) { var c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function lum(c) { return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b); }

  function ratioOf(a, b) {
    var la = lum(a);
    var lb = lum(b);
    var hi = Math.max(la, lb);
    var lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }

  function over(top, under) {
    var a = top.a + under.a * (1 - top.a);
    if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
    return {
      r: (top.r * top.a + under.r * under.a * (1 - top.a)) / a,
      g: (top.g * top.a + under.g * under.a * (1 - top.a)) / a,
      b: (top.b * top.a + under.b * under.a * (1 - top.a)) / a,
      a: a
    };
  }

  // Walks up from the element. Returns { color } for a solid result or { unknown: true }.
  function backgroundOf(el) {
    var layers = [];
    var node = el;
    while (node && node.nodeType === 1) {
      var cs = styleOf(node);
      var img = cs.backgroundImage;
      if (img && img !== 'none') return { unknown: true };
      var bg = parseRGB(cs.backgroundColor);
      if (bg === null) return { unknown: true };
      if (bg.a > 0) {
        layers.push(bg);
        if (bg.a >= 1) break;
      }
      node = node.parentElement;
    }
    var acc = { r: 255, g: 255, b: 255, a: 1 };
    for (var i = layers.length - 1; i >= 0; i--) acc = over(layers[i], acc);
    return { color: acc };
  }

  function ownText(el) {
    var kids = el.childNodes || [];
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].nodeType === 3 && /\S/.test(kids[i].textContent || '')) return true;
    }
    return false;
  }

  // ---- overflow
  var root = document.documentElement;
  var overflowX = (root.scrollWidth || 0) > window.innerWidth + 1;

  // ---- hero above the fold
  var h1 = all.filter(function (el) { return lower(el.tagName) === 'h1'; })[0];
  function isAction(el) {
    var tag = lower(el.tagName);
    var href = lower(attr(el, 'href'));
    var type = lower(attr(el, 'type'));
    var cls = lower(el.className && el.className.baseVal !== undefined ? '' : el.className);
    if (tag === 'a' && href.indexOf('tel:') === 0) return true;
    if (tag === 'button' || (tag === 'input' && (type === 'submit' || type === 'button'))) return true;
    return tag === 'a' && /(^|[\s_-])(btn|button|cta)($|[\s_-])/.test(cls);
  }
  var heroAboveFold = {
    h1: Boolean(h1 && isShown(h1) && inFold(h1)),
    action: all.some(function (el) { return isAction(el) && isShown(el) && inFold(el); })
  };

  // ---- small tap targets
  function isInteractive(el) {
    var tag = lower(el.tagName);
    var type = lower(attr(el, 'type'));
    if (tag === 'a') return attr(el, 'href') !== null;
    if (tag === 'button' || tag === 'select' || tag === 'textarea' || tag === 'summary') return true;
    if (tag === 'input') return type !== 'hidden';
    return lower(attr(el, 'role')) === 'button';
  }
  var smallTargets = [];
  all.forEach(function (el) {
    if (smallTargets.length >= MAX_ITEMS || !isInteractive(el) || !isShown(el)) return;
    var cs = styleOf(el);
    if (cs.display === 'inline') return;
    var r = rectOf(el);
    if (r.width < 24 || r.height < 24) {
      smallTargets.push({ selector: selectorOf(el), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 });
    }
  });

  // ---- real contrast
  var lowContrast = [];
  all.forEach(function (el) {
    if (lowContrast.length >= MAX_ITEMS || !ownText(el) || !isShown(el)) return;
    var cs = styleOf(el);
    var size = parseFloat(cs.fontSize) || 16;
    var weight = parseInt(cs.fontWeight, 10) || (cs.fontWeight === 'bold' ? 700 : 400);
    var large = size >= 24 || (size >= 18.66 && weight >= 700);
    var fg = parseRGB(cs.color);
    var bg = backgroundOf(el);
    if (!fg || bg.unknown) {
      lowContrast.push({ selector: selectorOf(el), ratio: 'unknown', size: size });
      return;
    }
    var solidFg = fg.a < 1 ? over(fg, bg.color) : fg;
    var ratio = ratioOf(solidFg, bg.color);
    if (ratio < (large ? 3 : 4.5)) {
      lowContrast.push({ selector: selectorOf(el), ratio: Math.round(ratio * 100) / 100, size: size });
    }
  });

  return {
    width: window.innerWidth,
    height: window.innerHeight,
    overflowX: overflowX,
    heroAboveFold: heroAboveFold,
    smallTargets: smallTargets,
    lowContrast: lowContrast
  };
})();
