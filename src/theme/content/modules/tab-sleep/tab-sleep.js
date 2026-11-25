/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* =============================================================================
 * Tab sleep: background tabs left alone for a while are unloaded.
 *
 * A browser left open for days only grows: every tab keeps its page, its
 * scripts and usually its own content process alive whether or not anyone
 * looks at it again. Firefox can unload tabs, but only when the OS says memory
 * is critically low -- by then an 8 GB Mac is already deep in swap and
 * everything is slow. This does it on time instead: a tab not looked at for
 * `cthulhu.tabsleep.minutes` (default 30) is discarded the way the tab
 * context menu's "Unload Tab" does it. It stays in the strip with its title
 * and icon, and reloads from session history when it is selected again.
 *
 * NEVER SLEPT: the selected tab, pinned tabs (which includes the Home tab --
 * pinning is how you say "keep this one alive", and Cmd+W already unloads a
 * pinned tab by hand), private tabs (session restore cannot bring them back),
 * and any tab playing sound, in picture-in-picture, sharing camera, mic or
 * screen, or holding a WebRTC call. Each sweep asks discardBrowser() without
 * forcing, so a page with a beforeunload handler (an unsaved form, a draft) or
 * an open tab-modal dialog refuses and keeps running.
 *
 * Each window sweeps its own tabs once a minute. Setting the pref to 0 turns
 * the whole thing off; a change takes effect on the next sweep.
 * ========================================================================== */
(function () {
  "use strict";

  const PREF_MINUTES = "cthulhu.tabsleep.minutes";
  const SWEEP_MS = 60 * 1000;

  let sweeping = false;

  function minutes() {
    return Services.prefs.getIntPref(PREF_MINUTES, 30);
  }

  function inUse(tab) {
    const browser = tab.linkedBrowser;
    if (
      tab.soundPlaying ||
      tab.pictureinpicture ||
      tab.hasAttribute("sharing") ||
      tab.undiscardable
    ) {
      return true;
    }
    try {
      if (webrtcUI.browserHasStreams(browser)) {
        return true;
      }
      if (browser.browsingContext?.currentWindowGlobal?.hasActivePeerConnections()) {
        return true;
      }
    } catch (e) {}
    return PrivateBrowsingUtils.isBrowserPrivate(browser);
  }

  function sleepable(tab, now, idleMs) {
    return (
      tab.linkedPanel &&
      !tab.selected &&
      !tab.multiselected &&
      !tab.pinned &&
      !tab.closing &&
      tab !== window.FirefoxViewHandler?._homeTab &&
      tab.linkedBrowser?.isRemoteBrowser &&
      now - tab.lastAccessed >= idleMs &&
      !inUse(tab)
    );
  }

  // Returns the tabs it put to sleep. `idleMs` lets the test sweep without
  // waiting half an hour.
  async function sweep(idleMs = minutes() * 60 * 1000) {
    if (sweeping || !(idleMs > 0) || window.closed) {
      return [];
    }
    sweeping = true;
    const slept = [];
    try {
      for (const tab of [...gBrowser.tabs]) {
        if (!sleepable(tab, Date.now(), idleMs)) {
          continue;
        }
        // Same order as gBrowser.explicitUnloadTabs: flush session state so
        // the tab comes back where it was, then check again -- it may have
        // been selected or started playing during the await.
        try {
          await gBrowser.prepareDiscardBrowser(tab);
        } catch (e) {
          continue;
        }
        if (sleepable(tab, Date.now(), idleMs) && gBrowser.discardBrowser(tab)) {
          slept.push(tab);
        }
      }
    } finally {
      sweeping = false;
    }
    return slept;
  }

  const timer = setInterval(() => {
    sweep().catch(e => console.error("[Cthulhu:tab-sleep] sweep failed:", e));
  }, SWEEP_MS);
  window.addEventListener("unload", () => clearInterval(timer), { once: true });

  window.CthulhuTabSleep = { sweep, sleepable: tab => sleepable(tab, Date.now(), minutes() * 60 * 1000) };
})();
