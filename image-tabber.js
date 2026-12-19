// ==UserScript==
// @name        Global: Image New Tabber
// @namespace   Violentmonkey Scripts
// @match       *://*/*
// @grant       none
// @version     2.0.0
// @author      chairmanbrando
// @description I don't think Alt- or Option-clicking on images does anything by
//              default, so why not use that as a trigger to open an image in a
//              new tab? Sites that are known to use programmatic resizing scripts
//              that can be "undone" are handled as I come across them.
// ==/UserScript==

// First, a couple shorty helpers.
const contains = (r, x, y) => (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
const area     = (el) => { const r = el.getBoundingClientRect(); return r.width * r.height; };
const urlParam = (url, param) => { new URL(url).searchParams.get(param) };

/**
 * Use the biggest `srcset` if available rather than the one selected for the
 * current viewport.
 */
function bestSrc(img) {
  if (! img.srcset) return img.currentSrc || img.src;

  let best = null, bestW = 0;

  for (const part of img.srcset.split(',')) {
    const [u, d = '1x'] = part.trim().split(/\s+/);

    // `2x` et al. are boosted in size reading as their quality is better.
    const w = parseFloat(d) * (d.endsWith('x') ? 10000 : 1);

    if (w > bestW) {
      bestW = w;
      best = u;
    }
  }

  return best ? new URL(best, location.href).href : (img.currentSrc || img.src);
}

/**
 * Recursively delve into shadow roots to handle custom elements.
 */
function deepElementsFromPoint(root, x, y, seen = new Set()) {
  const out = [];

  for (const el of root.elementsFromPoint(x, y)) {
    if (seen.has(el)) continue;

    seen.add(el);
    out.push(el);

    if (el.shadowRoot) out.push(...deepElementsFromPoint(el.shadowRoot, x, y, seen));
  }

  return out;
}

/**
 * Where we've clicked, drill down at that coordinate to find images.
 *
 * (1) Loop through every element stacked under the cursor starting with the
 *     topmost.
 *
 * (2) Fallback loop: `elementsFromPoint()` skips anything with "none" pointer
 *     events, so if it finds nothing, climb upward from the target and check
 *     descendants by their geometry. These are sorted by their area so that the
 *     smallest and therefore most precise is the one selected.
 */
function findImageAt(x, y, target) {
  for (const el of deepElementsFromPoint(document, x, y)) { // (1)
    const url = urlFor(el);
    if (url) return url;
  }

  for (let n = target, i = 0; n && i < 8; n = n.parentElement, i++) { // (2)
    const hits = [...n.querySelectorAll('img, video, picture source')]
                 .filter(c => contains(c.getBoundingClientRect(), x, y));

    hits.sort((a, b) => area(a) - area(b));

    for (const h of hits) {
      const u = urlFor(h);
      if (u) return u;
    }
  }

  return null;
}

/**
 * We may run into non-images we want to handle like videos with a `poster` set
 * or SVGs with a background image.
 */
function urlFor(el) {
  if (el instanceof HTMLImageElement) return bestSrc(el) || null;

  if (el instanceof HTMLVideoElement) {
    const s = el.currentSrc || el.src;
    return s && !s.startsWith('blob:') ? s : (el.poster || null);
  }

  if (el instanceof SVGImageElement) return el.href.baseVal || null;

  const bg = getComputedStyle(el).backgroundImage;
  const m = bg && bg.match(/url\(["']?(.*?)["']?\)/);

  return m ? m[1] : null;
}

/**
 * Modify the given URL to only contain the parameter we designate. The rest is
 * cruft we can safely get rid of.
 */
function urlKeepOnly(url, keeper) {
  const urlo = new URL(url);
  const kept = urlo.searchParams.get(keeper);

  urlo.search = "";

  if (kept !== null) {
    urlo.searchParams.set(keeper, kept);
  }

  return urlo.toString();
}

/**
 * In the capture phase, `window` is first, `document` second, and the root
 * element is third. If we tap into the latter two, it's possible, thought not
 * particularly likely, that we could get `stopImmediatePropagation()`'d.
 */
window.addEventListener('click', (e) => {
  if (! e.altKey || e.button !== 0) return;

  let url = findImageAt(e.clientX, e.clientY, e.target);
  if (! url) return;

  // Even with all the kerfuffles above, the image URL we get might not be the
  // best quality or the biggest available. So, for specific sites we can find
  // that best image manually.
  const host = window.location.hostname;

  if (host.includes('apnews.com')) {
    url = url.split('url=');
    url = (url.length > 1) ? decodeURIComponent(url[1]) : url[0];
  }

  else if (host.includes('bsky.app')) {
    url = url.replace('feed_thumbnail', 'feed_fullsize');
    url = url.replace('avatar_thumbnail', 'avatar');
  }

  // I don't read this dumb site, but it's the first not-AP one I hit.
  else if (host.includes('ft.com')) {
    url = urlKeepOnly(url, 'source');
  }

  // Use the image source directly if it makes sense.
  else if (url.includes('redditmedia.com')) {
    url = url.split('?')[0];
  }

  else if (host.includes('richmonder.org')) {
    url = url.replace(/\/size\/w\d+/, '')
  }

  else if (url.includes('squarespace-cdn.com')) {
    url = url.split('?')[0];
  }

  else if (host.includes('substack.com')) {
    url = url.split('/https');
    url = (url.length > 1) ? 'https' + decodeURIComponent(url[1]) : url[0];
  }

  else if (host.includes('washingtonpost.com')) {
    url = urlParam(url, 'url');
  }

  else if (host.includes('youtube.com') || host.includes('ggpht.com')) {
    url = url.replace(/s\d\d-/, 's2000-');
  }

  e.preventDefault();
  e.stopImmediatePropagation();

  window.open(url, '_blank', 'noopener');
}, true); // true = capture phase
