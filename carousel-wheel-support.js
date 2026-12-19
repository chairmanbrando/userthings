// ==UserScript==
// @name         Multi: Gallery Hover Wheel Scroll
// @namespace    Violentmonkey Scripts
// @match        https://*.wikipedia.org/wiki/*
// @match        https://apnews.com/*
// @match        https://bsky.app/*
// @match        https://old.reddit.com/*
// @match        https://rebrickable.com/*
// @match        https://www.gunbroker.com/*
// @match        https://www.imdb.com/*
// @match        https://sweetfox.st/*
// @match        https://www.zillow.com/*
// @grant        none
// @run-at       document-idle
// @version      1.3
// @author       chairmanbrando
// @description  Using the mouse wheel while hoving an image inside a gallery
//               navigates prev/next instead of scrolling the page. You may need
//               to pair this with a userstyle that hides on-hover imagery. That
//               is indeed a sentence I wrote but I cannot remember what the
//               hell I was talking about. Maybe it'll come to me.
// ==/UserScript==

const DEBOUNCEMS = 200;
let   lastFire   = 0;

function onWheel(e, selectors, bScroll) {
  const gallery = e.target.closest(selectors.gallery);
  if (! gallery) return;

  e.preventDefault();
  e.stopPropagation();

  const now = Date.now();
  if (now - lastFire < DEBOUNCEMS) return;
  lastFire = now;

  const step = gallery.querySelector(e.deltaY < 0 ? selectors.prev : selectors.next);
  if (step && step.checkVisibility()) step.click();

  // @todo handle scrolling the thing into view if necessary
}

function gallerySetup(selectors, bScroll = true) {
  document.addEventListener('wheel', (e) => onWheel(e, selectors, bScroll), { passive: false, capture: true })
}

const domain = new URL(window.location.href).hostname;

if (domain.includes('apnews.com'))      gallerySetup({ gallery: 'bsp-carousel',                   prev: 'button.previous',                     next: 'button.next' });
if (domain.includes('bsky.app'))        gallerySetup({ gallery: 'div[aria-label="Image viewer"]', prev: 'button[aria-label="Previous image"]', next: 'button[aria-label="Next image"]' });
if (domain.includes('gunbroker.com'))   gallerySetup({ gallery: 'div.carousel',                   prev: 'a.left',                              next: 'a.right' });
if (domain.includes('imdb.com'))        gallerySetup({ gallery: '.media-viewer',                  prev: '.media-viewer__page-left',            next: '.media-viewer__page-right' });
if (domain.includes('reddit.com'))      gallerySetup({ gallery: '.res-gallery',                   prev: '.res-step-previous',                  next: '.res-step-next' });
if (domain.includes('rebrickable.com')) gallerySetup({ gallery: '.col-lg-8:has(> .flexslider)',   prev: '.flex-prev',                          next: '.flex-next' });
if (domain.includes('sweetfox.st'))     gallerySetup({ gallery: 'div[class$="rowWrap"]',          prev: 'button[aria-label="Scroll left"]',    next: 'button[aria-label="Scroll right"]'});
if (domain.includes('wikipedia.org'))   gallerySetup({ gallery: '.mw-mmv-wrapper',                prev: '.mw-mmv-prev-image',                  next: '.mw-mmv-next-image' });
if (domain.includes('zillow.com'))      gallerySetup({ gallery: 'div[data-zmv-view="photo"]',     prev: 'button[title="Previous"]',            next: 'button[title="Next"]' });
