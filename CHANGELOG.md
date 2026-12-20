# Changelog

What each release of `rx-ui` changed, for the apps that pin it. SemVer:
before 1.0, a change that breaks an import bumps the middle number.

## 0.1.0 (2026-12-19)

- `rx-ui/tiles`: map tiles for a zoomed picture, for the zoom prefetch
  (photoRx 0.17.0): the grid at each zoom level, the gap a pan leaves,
  the tiles around the view nearest first, a one-at-a-time background
  runner that any edit or zoom stops, and a bounded cache.
