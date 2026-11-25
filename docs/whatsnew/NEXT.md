# What's new since 1.0.9

Hand-written notes for the next release. The release workflow uses the bullets
below as the "Changes" section of the GitHub release and the post-update page
(`docs/whatsnew/<version>/`) — but only while the heading's "since" version is
the previous tag, so a stale file after a release is ignored and the commit
list is used instead. Rewrite the heading and the bullets for each release.

- **Idle tabs go to sleep, so memory stops creeping up.** A background tab you haven't looked at for 30 minutes is unloaded: it stays in the tab strip with its title and icon and reloads when you click it. Pinned tabs, private tabs, and anything playing sound, in picture-in-picture or in a call are never touched, and neither is a page that warns you about unsaved changes. Change the time with `cthulhu.tabsleep.minutes` in `about:config` (0 turns it off). Cthulhu on macOS also now reacts when the system runs critically low on memory, unloading the least recently used tab or freeing caches; Firefox only does that on its Nightly builds.
