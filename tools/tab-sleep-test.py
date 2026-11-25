"""End-to-end check for the tab-sleep module (src/theme/content/modules/
tab-sleep/) and the macOS low-memory response pref: idle background tabs are
unloaded, every exempt kind of tab is left running, a slept tab comes back when
selected, and the once-a-minute timer really fires.

    cd engine && ./mach python ../tools/tab-sleep-test.py

Needs ./mach python (the in-tree marionette_driver) and a built app bundle.
Serves its own local pages, so it runs offline. Takes about two minutes, most
of it waiting for the real timer.
"""

import os, tempfile, time
from marionette_driver.marionette import Marionette
BIN = os.path.join(os.getcwd(), "obj-aarch64-apple-darwin25.5.0",
                   "dist", "Cthulhu.app", "Contents", "MacOS", "Cthulhu")
_fixture_dir = tempfile.mkdtemp(prefix="cthulhu-sleepfix-")
PAGES = {
    "idle": "<title>IdlePage</title><h1>idle</h1>",
    "fresh": "<title>FreshPage</title><h1>fresh</h1>",
    "pinned": "<title>PinnedPage</title><h1>pinned</h1>",
    "sound": "<title>SoundPage</title><h1>sound</h1>",
    "draft": "<title>DraftPage</title><script>addEventListener('beforeunload',"
             " e => { e.preventDefault(); e.returnValue = ''; });</script><h1>draft</h1>",
    "timer": "<title>TimerPage</title><h1>timer</h1>",
}
URLS = {}
for name, body in PAGES.items():
    p = os.path.join(_fixture_dir, name + ".html")
    with open(p, "w") as f:
        f.write("<!doctype html>" + body + "\n")
    URLS[name] = "file://" + p

m = Marionette(bin=BIN, gecko_log="-",
               prefs={"marionette.log.level": "Error"},
               app_args=["-remote-allow-system-access", "-profile",
                         tempfile.mkdtemp(prefix="cthulhu-sleep-")])
m.start_session()
fails = []


def check(label, ok, detail=""):
    if not ok:
        fails.append(label)
    print(f"{'PASS' if ok else 'FAIL'} {label}  {detail}")


try:
    m.set_context("chrome")
    time.sleep(2)
    print("=====TABSLEEP=====")

    r = m.execute_script("""
      return { minutes: Services.prefs.getIntPref("cthulhu.tabsleep.minutes", -1),
               mask: Services.prefs.getIntPref("browser.lowMemoryResponseMask", -1),
               // Marionette's own recommended prefs turn this off on the user
               // branch, so read what the browser ships.
               unload: Services.prefs.getDefaultBranch("").getBoolPref("browser.tabs.unloadOnLowMemory", false),
               loaded: (window.CthulhuLoader?.loaded || []).map(x => x.id || x),
               api: typeof window.CthulhuTabSleep?.sweep };
    """)
    check("prefs ship: tabs sleep after 30 min, macOS memory pressure gets both responses",
          r["minutes"] == 30 and r["mask"] == 3 and r["unload"], r)
    check("module is loaded into the window", r["api"] == "function" and "tab-sleep" in str(r["loaded"]), r)

    m.execute_script("""
      const U = arguments[0];
      const sp = Services.scriptSecurityManager.getSystemPrincipal();
      const add = u => gBrowser.addTab(u, { triggeringPrincipal: sp });
      window._t = {};
      for (const k of ["idle", "fresh", "pinned", "sound", "draft"]) window._t[k] = add(U[k]);
      gBrowser.pinTab(window._t.pinned);
      FirefoxViewHandler.openTab();
    """, script_args=(URLS,))
    time.sleep(4)

    # Age every tab but "fresh" by two hours. The Home tab and the selected
    # tab are aged too, so it is the rule that spares them, not their age.
    r = m.execute_script("""
      const T = window._t, old = Date.now() - 2 * 3600 * 1000;
      for (const t of gBrowser.tabs) if (t !== T.fresh) t._lastAccessed = old;
      T.sound.setAttribute("soundplaying", "true");
      // A page only gets to hold off an unload once the user has interacted
      // with it; nobody types into a test page, so lift that requirement.
      Services.prefs.setBoolPref("dom.require_user_interaction_for_beforeunload", false);
      window._selected = gBrowser.selectedTab;
      window._home = FirefoxViewHandler._homeTab;
      return { home: !!window._home, homePinned: window._home?.pinned,
               loaded: Object.fromEntries(Object.entries(T).map(([k, t]) => [k, !!t.linkedPanel])) };
    """)
    check("setup: every test tab is loaded, Home tab exists",
          all(r["loaded"].values()) and r["home"], r)

    r = m.execute_async_script("""
      const done = arguments[arguments.length - 1];
      CthulhuTabSleep.sweep(3600 * 1000).then(slept => {
        const T = window._t;
        const state = t => !!t.linkedPanel;
        done({ slept: slept.map(t => t.label),
               idle: state(T.idle), fresh: state(T.fresh), pinned: state(T.pinned),
               sound: state(T.sound), draft: state(T.draft),
               home: state(window._home), selected: state(window._selected),
               tabs: gBrowser.tabs.length,
               idleLabel: T.idle.label, idleStillThere: gBrowser.tabs.includes(T.idle) });
      });
    """)
    # The harness's own start tab is idle and in the background too, so it
    # may go as well; only the test tabs are judged.
    check("an idle background tab is unloaded", not r["idle"] and "IdlePage" in r["slept"], r["slept"])
    check("...and stays in the strip with its title",
          r["idleStillThere"] and r["idleLabel"] == "IdlePage", r["idleLabel"])
    check("a tab used within the limit is left running", r["fresh"])
    check("a pinned tab is left running", r["pinned"])
    check("a tab playing sound is left running", r["sound"])
    check("a page that asks before it is left (unsaved work) is left running", r["draft"])
    check("the Home tab is left running", r["home"])
    check("the selected tab is left running", r["selected"])

    m.execute_script("gBrowser.selectedTab = window._t.idle;")
    time.sleep(4)
    r = m.execute_script("""
      const t = window._t.idle;
      return { back: !!t.linkedPanel, url: t.linkedBrowser.currentURI.spec, label: t.label };
    """)
    check("selecting a slept tab brings the page back",
          r["back"] and r["url"].endswith("idle.html") and r["label"] == "IdlePage", r)

    r = m.execute_async_script("""
      const done = arguments[arguments.length - 1];
      gBrowser.selectedTab = window._selected;
      window._t.idle._lastAccessed = Date.now() - 2 * 3600 * 1000;
      Services.prefs.setIntPref("cthulhu.tabsleep.minutes", 0);
      CthulhuTabSleep.sweep().then(slept => {
        done({ slept: slept.length, idle: !!window._t.idle.linkedPanel });
      });
    """)
    check("minutes = 0 turns it off", r["slept"] == 0 and r["idle"], r)

    # The real timer, with the real pref: one minute, swept once a minute.
    m.execute_script("""
      const sp = Services.scriptSecurityManager.getSystemPrincipal();
      window._timer = gBrowser.addTab(arguments[0], { triggeringPrincipal: sp });
    """, script_args=(URLS["timer"],))
    time.sleep(3)
    m.execute_script("""
      window._timer._lastAccessed = Date.now() - 5 * 60 * 1000;
      Services.prefs.setIntPref("cthulhu.tabsleep.minutes", 1);
    """)
    deadline = time.time() + 75
    slept = False
    while time.time() < deadline and not slept:
        time.sleep(5)
        slept = m.execute_script("return !window._timer.linkedPanel;")
    check("the once-a-minute timer unloads an idle tab on its own", slept)
    print(f"\nRESULT: {'ALL PASS' if not fails else 'FAILED: ' + ', '.join(fails)}")
    print("=====END=====")
finally:
    # The draft page would hold up quit with a "leave page?" prompt.
    try:
        m.execute_script("""
          Services.prefs.clearUserPref("dom.require_user_interaction_for_beforeunload");
          if (window._t?.draft) gBrowser.removeTab(window._t.draft, { skipPermitUnload: true });
        """)
    except Exception:
        pass
    m.quit()
