// ==UserScript==
// @name         Reddit: Inline Image Hover Expando
// @namespace    Violentmonkey Scripts
// @version      1.2
// @author       chairmanbrando
// @description  Hovering a plain image link inside a comment body auto-expands
//               its RES inline preview; unhovering collapses it again. It's
//               measured and resized to fit rather than fall off the bottom of
//               the viewport.
// @match        https://old.reddit.com/*
// @grant        none
// @run-at       document-idle
// @note         This obviously won't work if you don't use RES on old reddit
//               like you should be if you're a millennial or older.
// ==/UserScript==

(function () {
	'use strict';

  /** @fn findExpandoButton */
	function findExpandoButton(link) {
		const span = link.nextElementSibling;
		if (! span || ! span.classList.contains('res-freetext-expando')) return null;
		return span.querySelector('a.expando-button');
	}

  /** @fn imageFittage */
  function imageFittage(link) {
    const MARGIN = 8;
    let frames = 0;

    /** @fn imageFittage/findBox */
    function findBox() {
      const body = link.closest('.usertext-body');
      for (const box of body.querySelectorAll('.res-expando-box')) {
        if (link.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING) return box;
      }
      return null;
    }

    /** @fn imageFittage/fit */
    function fit(img) {
      const rect = img.getBoundingClientRect();
      const availH = Math.max(50, window.innerHeight - rect.top - MARGIN);
      const availW = Math.max(50, document.documentElement.clientWidth - rect.left - MARGIN);

      // Only ever shrink below what RES chose; never grow past it.
      const resH = parseFloat(img.style.maxHeight) || Infinity;
      const resW = parseFloat(img.style.maxWidth) || Infinity;
      img.style.maxHeight = Math.min(resH, availH) + 'px';
      img.style.maxWidth = Math.min(resW, availW) + 'px';

      // RES's fixed-height wrapper would otherwise keep the old space.
      const sizer = img.closest('.res-image > div');
      if (sizer) sizer.style.height = 'auto';
    }

    /** @fn imageFittage/tick */
    function tick() {
      const box = findBox();
      const img = box && box.querySelector('img.res-image-media');
      if (img && img.getClientRects().length) return fit(img);
      if (++frames < 60) requestAnimationFrame(tick); // Give up after 1s.
    }

    requestAnimationFrame(tick);
  }

  /** @fn matchLink */
	function matchLink(target) {
		const link = target.closest('a');
		if (! link) return null;
		if (! link.closest('.usertext-body')) return null;
    if (link.textContent !== '<image>') return null;
		return findExpandoButton(link) ? link : null;
	}

  /** @ev document/mouseover */
	document.addEventListener('mouseover', function (e) {
		const link = matchLink(e.target);
		if (! link) return;

		const button = findExpandoButton(link);
		if (button && button.classList.contains('collapsed')) {
			button.click();
      imageFittage(link);
		}
	});

  /** @ev document/mouseout */
	document.addEventListener('mouseout', function (e) {
		const link = matchLink(e.target);
		if (! link) return;

		const button = findExpandoButton(link);
		if (button && ! button.classList.contains('collapsed')) {
			button.click();
		}
	});

})();
