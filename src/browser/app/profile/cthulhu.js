// -*- Mode: javascript; c-basic-offset: 2; indent-tabs-mode: nil -*-
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/.

// ============================================================================
// Cthulhu default preferences (debloat)
//
// DEFAULT preferences only: every entry uses pref(), which sets the value on the
// *default* branch, so users can still override any of them in about:config.
// (lockPref() would make them read-only — we intentionally do NOT use it.)
//
// Load order note: Firefox reads defaults/preferences/*.js in REVERSE
// alphabetical order (see modules/libpref/Preferences.cpp: pref_CompareFileNames
// swaps its args, and the omni path iterates in reverse), so the alphabetically
// EARLIEST filename is loaded LAST and wins. "cthulhu.js" sorts before
// "firefox.js", so these values are applied after — and override — Mozilla's
// upstream defaults.
// ============================================================================

// -- Telemetry & data collection (off) --
pref("toolkit.telemetry.enabled", false);
pref("toolkit.telemetry.unified", false);
pref("toolkit.telemetry.archive.enabled", false);
pref("datareporting.healthreport.uploadEnabled", false);
pref("datareporting.policy.dataSubmissionEnabled", false);
pref("app.shield.optoutstudies.enabled", false);
pref("app.normandy.enabled", false);

// -- Pocket & recommendations (off) --
pref("extensions.pocket.enabled", false);
pref("browser.discovery.enabled", false);
pref("extensions.htmlaboutaddons.recommendations.enabled", false);

// -- New-tab sponsored content (off) --
pref("browser.newtabpage.activity-stream.showSponsored", false);
pref("browser.newtabpage.activity-stream.showSponsoredTopSites", false);
pref("browser.newtabpage.activity-stream.feeds.section.topstories", false);

// -- Firefox Accounts / Sync (off) --
pref("identity.fxaccounts.enabled", false);

// -- Annoyances (off) --
pref("browser.shell.checkDefaultBrowser", false);
pref("browser.aboutConfig.showWarning", false);

// -- First-run "import from another browser" onboarding (fresh-install opt-in) --
// The unofficial branding sets startup.homepage_welcome_url to "" (see
// browser/branding/unofficial/pref/firefox-branding.js), which suppresses
// about:welcome on first run -> the onboarding import step never appears.
// Point it at about:welcome so a brand-new profile gets the onboarding flow,
// whose easy-setup screen offers "import your data" (the embedded migration
// wizard, which auto-detects installed browsers incl. Chrome). This wins over
// the branding value because defaults/preferences/*.js load in REVERSE
// alphabetical order, so "cthulhu.js" loads after "firefox-branding.js".
pref("startup.homepage_welcome_url", "about:welcome");
// Required gates for the embedded import step (both are Firefox defaults; set
// explicitly so the fork's first-run-import intent stays stable):
pref("browser.aboutwelcome.enabled", true);
pref("browser.migrate.content-modal.about-welcome-behavior", "embedded");

// -- Home page / startup: the New Tab grid --
// about:cthulhu is registered as a privileged built-in page at chrome startup
// (see theme/content/newtab/AboutCthulhu.sys.mjs), which also overrides the New
// Tab URL. Startup + new windows open the New Tab grid (about:cthulhu), so the
// home grid is NOT auto-opened as its own tab; it's reached on demand via the
// home button (which loads about:cthulhu#home in the current tab). The two grids
// keep separate saved layouts. Default (not locked) so it stays overridable.
pref("browser.startup.homepage", "about:cthulhu");

// -- Caret browsing OFF -- prevents the stray blinking text caret from appearing
// in non-editable page content, and disables the F7 shortcut that toggles it.
pref("accessibility.browsewithcaret", false);
pref("accessibility.browsewithcaret_shortcut.enabled", false);

// -- Extensions button: hidden by default (Cthulhu ships no extensions, so it's
// dead toolbar space) instead of always shown. Firefox default is true; this
// is the same pref its own toolbar right-click menu's "Always Show in Toolbar"
// checkbox controls, so re-checking that box (or installing an extension that
// needs attention) brings it back -- nothing else to configure.
pref("extensions.unifiedExtensions.button.always_visible", false);

// -- Ambient theming: weather kill switch (privacy) --
// The ambient theme derives its palette from time of day (computed locally from
// a solar formula -- no network) and, optionally, current weather from
// Open-Meteo. The weather lookup is the ONLY outbound request this browser makes
// beyond normal browsing that involves location, so it gets an explicit switch.
//
// Set to false and no coordinates ever leave the machine: the Open-Meteo request
// is skipped entirely and theming falls back to time-of-day only. Documented in
// PRIVACY.md.
//
// Default true = feature works as designed. Flip this one value to false if you
// would rather ship weather theming as opt-in.
pref("cthulhu.ambient.weather.enabled", true);

// -- Favicons --
// Quick links and folder entries show each site's real icon. It is fetched and
// inlined, and the search order is deliberately the most private one that
// still works -- the site itself, which already knows you are interested in
// it, and nobody else unless it comes up short:
//
//   1. https://<host>/apple-touch-icon.png, then -precomposed.png
//   2. https://<host>/favicon.ico
//   3. the <link rel="icon"> tags in https://<host>/ -- only if 1-2 found
//      nothing big enough, and only the first 64 KB of the page is read
//   4. icons.duckduckgo.com -- fallback, for hosts serving no icon at all
//
// Steps 1-3 ask nobody but the linked site. Set this pref to false and step 4
// goes away, as does any icon step 3 finds on a CDN the site does not own:
// nothing but the linked host is then ever contacted, and a host with no icon
// of its own falls back to the placeholder.
//
// Why so many steps: /favicon.ico alone is 32x32 on a good day and 16x16 on an
// ordinary one, and a quick-link tile draws 96 device pixels. The result is
// cached on disk for a month, so the extra requests are once per host.
//
// Until 1.0.5 Google's s2 favicon service was tried FIRST, which meant Google
// normally received the domain list of every quick link and folder. It has
// been removed entirely.
//
// Documented in PRIVACY.md.
pref("cthulhu.favicons.remote", true);

// -- Memory: put idle tabs to sleep --
// A background tab not looked at for this many minutes is unloaded (it stays
// in the strip and reloads when selected). Pinned, private, playing and
// in-a-call tabs are never touched, nor is a page with unsaved work that asks
// before it is left. 0 turns it off. See content/modules/tab-sleep/.
pref("cthulhu.tabsleep.minutes", 30);

// And answer macOS when it says memory is critical. Firefox has the response
// built in -- unload the least recently used tab, or if none can go, tell
// every process to drop caches and collect garbage -- but only Nightly turns
// it on; release builds ship 0 (record it and do nothing), so a Mac deep in
// swap got no help from the browser at all. 3 = both responses.
pref("browser.lowMemoryResponseMask", 3);

// -- Share a tab's audio with a screen share --
// Firefox's getDisplayMedia ignores the audio constraint entirely, so sharing
// a film in a Firefox tab is always silent. With this on, a screen share from
// a tab that asks for audio also asks YOU which tab's audio to send, and mixes
// that tab's whole output into the stream -- what Chromium calls "share tab
// audio". See content/modules/tab-audio/.
pref("cthulhu.tabaudio.enabled", true);

// Offer the audio step even when the page did not ask for audio. Off by
// default: a page that asks for none gets none, and is never prompted. Worth
// turning on for a site that stopped asking because no Firefox ever answered.
pref("cthulhu.tabaudio.always_offer", false);

// Left OFF, as in stock Firefox -- and tab audio works anyway.
//
// This pref is what lets getUserMedia({audio: {mediaSource: "audioCapture"}})
// mix everything a tab is playing into one track. Upstream gates that on the
// pref alone, not on who is asking, so turning it on would let a WEB PAGE ask
// too: only for its own tab and only behind a permission prompt, but a page
// that talked you into "allow" would also hear any cross-origin iframe in that
// tab, which it otherwise could not.
//
// Cthulhu patches the check instead (src/dom/media/MediaManager-cpp.patch): a
// CallerType::System caller -- Cthulhu's own tab-audio code, which
// only ever captures a tab you picked by hand -- is let past it, and web pages
// keep the stock behaviour. Turning this on restores upstream's wider rule.
pref("media.getusermedia.audio.capture.enabled", false);

// -- Admin panel (home page) --
// Off by default. Turn it on and a small "admin" button appears next to the
// widget-settings gear, opening a panel of developer-side controls
// (newtab/admin.js).
//
// This is a DISCOVERABILITY gate, not a security boundary: the source is
// public, so anyone can flip this for their own copy. What actually protects
// the controls that reach OTHER people (Rishi's mood, below) is the admin
// token: a secret the owner sets on the relay and types into the panel, never
// one shipped in the binary, where it would be extractable.
pref("cthulhu.admin.enabled", false);
// The admin token, as typed into the panel. Empty means "this panel only
// changes things locally". Never has a shipped value.
pref("cthulhu.admin.token", "");

// Rishi's mood: the LOCAL CACHE of a value held on the relay (relay/worker.js,
// GET /rishi). The Pet widget polls it and writes it here, and tiles follow
// the pref live. The admin panel writes it both here (so this machine updates
// at once) and to the relay (so the other browser does). Empty = no bubble.
pref("cthulhu.pet.rishi.mood", "");
// Rishi's look: "" for Rishi, "tea" for the Tea sprite (assets/tea.png). Per
// machine on purpose -- the admin panel's switch touches only this pref.
pref("cthulhu.pet.rishi.variant", "");
// The relay's updatedAt stamp last applied here. A poll that returns the same
// stamp changes nothing, so a locally set value is not "corrected" back.
pref("cthulhu.pet.rishi.syncedAt", "");

// -- Compact mode (vertical tabs) --
// With vertical tabs on, hides the tab strip until the pointer touches the
// window edge, Zen-style. Toggle with Ctrl/Cmd+Alt+C or the sidebar/toolbar
// context menu (modules/compact-mode). Inert with horizontal tabs.
pref("cthulhu.compact.mode", false);
// The column's width in px: drag its inner edge. Sizes the toolbox, the tabs
// and the player together (clamped to 200..520 by the module).
pref("cthulhu.compact.width", 260);

// -- Theme --
// The browser-wide palette (content/themes.js): a preset id, or "ambient" to
// follow the time of day. "night" is what the chrome shipped locked to before
// the engine existed; the home page now follows the same pref, so the two are
// always the same palette. The Theme widget on the home page writes these.
pref("cthulhu.theme", "night");
pref("cthulhu.theme.favorites", "[]");

// -- Override Surfer's hardcoded Zen Browser URLs --
// Surfer (the Zen Browser build tool) generates the branding pref file
// browser/branding/<brand>/pref/firefox-branding.js with zen-browser.app URLs
// baked in -- see configureProfileBranding() in its branding-patch. Left alone,
// a branded build would point users at Zen Browser from the About dialog's
// release-notes link, from the post-update "what's new" page, and from the
// update-failure fallback pages.
//
// These win by load order: defaults/preferences/*.js are read in REVERSE
// alphabetical order, and "cthulhu.js" sorts before "firefox-branding.js", so
// this file is applied last (same mechanism documented at the top of this file).
// Post-update "what's new" page. Opened ONCE after an update changes the
// milestone (BrowserContentHandler's OVERRIDE_NEW_MSTONE path), resolved
// through Services.urlFormatter, which substitutes %VERSION%. CI publishes
// the matching page under docs/whatsnew/<version>/ at release time.
pref("startup.homepage_override_url", "https://eventide-03.github.io/Cthulhu/whatsnew/%VERSION%/");
pref("startup.homepage_welcome_url.additional", "");
pref("app.update.url.manual", "https://github.com/Eventide-03/Cthulhu/releases");
pref("app.update.url.details", "https://github.com/Eventide-03/Cthulhu/releases");
pref("app.releaseNotesURL", "https://github.com/Eventide-03/Cthulhu/releases");
pref("app.releaseNotesURL.aboutDialog", "https://github.com/Eventide-03/Cthulhu/releases");
pref("app.releaseNotesURL.prompt", "https://github.com/Eventide-03/Cthulhu/releases");

// -- Media plugins (Widevine DRM, OpenH264) --
// Upstream's URL, with ONE change: %VERSION% -> %PLATFORM_VERSION%.
//
// %VERSION% is Services.appinfo.version, which in Cthulhu is OUR version
// (1.0.x), not Firefox's. Mozilla's update server picks the plugins by Firefox
// version, so it answered Cthulhu with an empty list: Widevine never installed,
// every DRM site (Netflix, Disney+, Spotify's web player...) sat on "installing
// components needed to play the audio or video on this page" forever and then
// called the browser unsupported, and OpenH264 (H.264 in WebRTC calls) never
// arrived either. %PLATFORM_VERSION% is the Gecko version (153.x) -- what a
// stock Firefox sends here. Measured against aus5.mozilla.org: version 1.0.7
// -> no add-ons; 153.5.0 -> gmp-widevinecdm 4.10 + gmp-gmpopenh264 2.6.
//
// extensions.systemAddon.update.url has the same %VERSION% and is deliberately
// NOT changed: with a real Firefox version it would start installing
// Mozilla's system add-on updates (today an IP Protection/VPN activator).
pref("media.gmp-manager.url", "https://aus5.mozilla.org/update/3/GMP/%PLATFORM_VERSION%/%BUILD_ID%/%BUILD_TARGET%/%LOCALE%/%CHANNEL%/%OS_VERSION%/%DISTRIBUTION%/%DISTRIBUTION_VERSION%/update.xml");

// -- Automatic updates (on by default) --
// app.update.auto is a real pref on macOS/Linux; on Windows the value lives in
// a per-installation config file and this pref supplies the initial default.
pref("app.update.auto", true);
// The background update agent checks for and stages updates while the browser
// is closed, so an update is ready on next launch rather than downloading then.
pref("app.update.background.enabled", true);
pref("app.update.background.scheduling.enabled", true);
// If the running build is older than this many days, BrowserGlue kicks off a
// background update check at startup (firefox.js turns the behaviour on with
// app.update.checkInstallTime; this supplies the threshold it reads). Upstream
// defines it per branding -- 63 for official/release, 2 for nightly -- but the
// branding directory Surfer generates omits it entirely, so getIntPref threw
// NS_ERROR_UNEXPECTED at BrowserGlue.sys.mjs:445 on every startup and the
// check never ran.
//
// ZERO, so the gate always passes and EVERY startup checks.
//
// This is not a new code path. BrowserGlue._checkForOldBuildUpdates() already
// runs once per session, from _onFirstWindowLoaded; the threshold only decides
// whether it does anything. At 63 a build had to age for two months before its
// first startup check, and until then the only checks came from the 6-hourly
// background timer -- which is fine for Mozilla, whose interval exists to
// spread hundreds of millions of clients across their own servers. Our manifest
// is a static file on a CDN, so there is no load to spread, and the sooner a
// security fix reaches the handful of people running this, the better.
//
// The check is dispatched to idle and does not block startup. It does not
// replace the background timer; a browser left running all day still uses it.
pref("app.update.checkInstallTime.days", 0);

// -- Feature-request relay --
// The PUBLIC URL of the Cloudflare Worker that forwards feature requests to
// Discord. This is not a secret -- it is a public endpoint, and deliberately so:
// the Discord webhook itself lives only in the Worker's environment, because a
// webhook baked into the browser would be extractable from the binary.
//
// Set it to your deployed Worker URL (see relay/README.md); empty, and the
// Rishi pet's feature-request form says so instead of failing silently. The
// same Worker also holds Rishi's shared mood (GET/PUT /rishi).
pref("cthulhu.relay.url", "https://cthulhu-relay.cthulhubrowser.workers.dev");
