// ==UserScript==
// @name        YouTube: 1.5x Me, Baby
// @namespace   Violentmonkey Scripts
// @match       https://www.youtube.com/*
// @grant       none
// @version     1.1
// @author      chairmanbrando
// @description Who has time to watch videos on 1.0x speed anymore? This defaults
//              videos to 1.5x except when it can ascertain it's in the "Music"
//              category and/or when the video is 30 seconds or less in length.
// @require     https://raw.githubusercontent.com/uzairfarooq/arrive/v2.5.2/minified/arrive.min.js
// @noframes
// ==/UserScript==

const arriveOnce = { onceOnly: true, existing: true };

// The video we're currently working on. Any callback still waiting on an older
// video checks this and bails, so a fast click-through can't apply the wrong
// speed to the wrong video.
let currentVideoId = null;

/**
 * Let's get this dorodango rolling. YouTube only ever reloads parts of a page
 * as you navigate around, so we have to watch for the arrival of relevant bits.
 *
 * If the video has been flagged as age-restricted, an interstitial will be pre-
 * sented first, so we click through it. That container can linger (hidden)
 * after you leave such a video, so we only act on it when it's visible.
 */
document.addEventListener('yt-page-data-updated', () => {
  currentVideoId = (location.pathname === '/watch')
    ? new URLSearchParams(location.search).get('v')
    : null;

  if (! currentVideoId) return;

  const videoId = currentVideoId;
  const inter   = document.querySelector('#player-error-message-container');

  if (inter && inter.offsetParent !== null) {
    inter.arrive('button', arriveOnce, (button) => button.click());
  }

  document.arrive('#microformat', arriveOnce, (div) => onPageDataUpdated(div, videoId));
});

/**
 * We've got the div we're after, `#microformat`, so let's find the schema for
 * *this* video. On a fresh page load it's already there; on in-app navigation
 * it gets filled in (or replaced) shortly after, so we watch for that. We match
 * on the video ID so we don't pick up the previous video's schema.
 */
function onPageDataUpdated(div, videoId) {
  const readSchema = () => {
    for (const script of div.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const data = JSON.parse(script.textContent);
        if (data && JSON.stringify(data).includes(videoId)) return data;
      } catch {
        // Empty or half-written; wait for the next change.
      }
    }

    return null;
  };

  const found = readSchema();
  if (found) return onSchemaUpdate(found, videoId);

  const observer = new MutationObserver(() => {
    if (videoId !== currentVideoId) return observer.disconnect();

    const data = readSchema();

    if (data) {
      observer.disconnect();
      onSchemaUpdate(data, videoId);
    }
  });

  // Watch the whole div: YouTube sometimes swaps the <script> out entirely
  // rather than writing into the existing one.
  observer.observe(div, { childList: true, subtree: true, characterData: true });

  // Don't watch forever if the schema never shows up.
  setTimeout(() => observer.disconnect(), 10000);
}

/**
 * The schema we're looking for has come, so let's wait for the player itself.
 */
function onSchemaUpdate(schema, videoId) {
  document.arrive('#movie_player', arriveOnce, (player) => {
    onPlayerArrival(player, schema, videoId);
  });
}

/**
 * The player element sticks around between videos, so it may still be showing
 * the previous one (or have no duration yet). Wait until it has switched to
 * this video and knows how long it is.
 */
function onPlayerArrival(player, schema, videoId) {
  const video  = player.querySelector('video');
  const events = ['loadedmetadata', 'durationchange', 'progress', 'playing'];

  // Returns true once we're done, whether we applied a speed or gave up.
  const apply = () => {
    if (videoId !== currentVideoId) return true;
    if (player.getVideoData?.()?.video_id !== videoId) return false;

    const duration = player.getDuration();
    if (! (duration > 0)) return false;

    if (duration >= 31) {
      player.setPlaybackRate(schema?.genre === 'Music' ? 1.0 : 1.5);
    }

    return true;
  };

  if (apply() || !video) return;

  const retry = () => {
    if (apply()) events.forEach((type) => video.removeEventListener(type, retry));
  };

  events.forEach((type) => video.addEventListener(type, retry));
}
