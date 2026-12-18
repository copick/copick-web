# Changelog

## [0.1.13](https://github.com/copick/copick-web/compare/server-v0.1.12...server-v0.1.13) (2026-12-18)


### Bug Fixes

* show the README screenshot at the right proportions on PyPI ([#225](https://github.com/copick/copick-web/issues/225)) ([04a1799](https://github.com/copick/copick-web/commit/04a179926a6b56e34bbedd29f402f86ca278137a))

## [0.1.12](https://github.com/copick/copick-web/compare/server-v0.1.11...server-v0.1.12) (2026-12-18)


### Build System

* use the README as the PyPI description ([#219](https://github.com/copick/copick-web/issues/219)) ([e9d30e1](https://github.com/copick/copick-web/commit/e9d30e14fa74f75024a0afeee22b9edb33f9de0b))

## [0.1.11](https://github.com/copick/copick-web/compare/server-v0.1.10...server-v0.1.11) (2026-12-18)


### Bug Fixes

* **deps:** consolidate Dependabot updates; vtk.js 38.2.20 ([#217](https://github.com/copick/copick-web/issues/217)) ([1b75e53](https://github.com/copick/copick-web/commit/1b75e534685dfee940593e7f46462129f4aab922))

## [0.1.10](https://github.com/copick/copick-web/compare/server-v0.1.9...server-v0.1.10) (2026-12-10)


### Bug Fixes

* **deps:** consolidate Dependabot updates and security alerts; vtk.js 38.2 ([#186](https://github.com/copick/copick-web/issues/186)) ([f9b5cac](https://github.com/copick/copick-web/commit/f9b5cac2c875b12b46b278f1a93ceb85835f5d31))

## [0.1.9](https://github.com/copick/copick-web/compare/server-v0.1.8...server-v0.1.9) (2026-11-13)


### Bug Fixes

* **deps:** consolidate Dependabot updates; copick 1.32, vtk.js 38.0.9 ([#151](https://github.com/copick/copick-web/issues/151)) ([7d59a9b](https://github.com/copick/copick-web/commit/7d59a9b13bd2f92fc253a97e492f50e0df827a12))
* registry overlay root ([#149](https://github.com/copick/copick-web/issues/149)) ([ba15ef3](https://github.com/copick/copick-web/commit/ba15ef3c827e56cedd63322aed99b235d711b05f))

## [0.1.8](https://github.com/copick/copick-web/compare/server-v0.1.7...server-v0.1.8) (2026-11-03)


### Bug Fixes

* **deps:** consolidate Dependabot updates; idetik 0.52, vtk.js 38 ([#125](https://github.com/copick/copick-web/issues/125)) ([3f15f91](https://github.com/copick/copick-web/commit/3f15f918be60698097bca9d2979a51416b1a34fe))

## [0.1.7](https://github.com/copick/copick-web/compare/server-v0.1.6...server-v0.1.7) (2026-10-27)


### Features

* embeddable read-only app factory, and ?session= to show one session's layers ([#101](https://github.com/copick/copick-web/issues/101)) ([a88b961](https://github.com/copick/copick-web/commit/a88b961a1323de15db0dd4f962aaf4403b313200))

## [0.1.6](https://github.com/copick/copick-web/compare/server-v0.1.5...server-v0.1.6) (2026-10-26)


### Features

* show copick meshes in the 3D view ([#92](https://github.com/copick/copick-web/issues/92)) ([e349bcd](https://github.com/copick/copick-web/commit/e349bcde894bce9e65459bdb41747f96116b2d0a))

## [0.1.5](https://github.com/copick/copick-web/compare/server-v0.1.4...server-v0.1.5) (2026-10-26)


### Features

* publish copick-web to PyPI with the web UI bundled ([#39](https://github.com/copick/copick-web/issues/39)) ([6323e7c](https://github.com/copick/copick-web/commit/6323e7c7873385f76d3302e51aa78e7f265111e6))


### Bug Fixes

* require Python 3.11 for the server, so Dependabot can update uv.lock ([#69](https://github.com/copick/copick-web/issues/69)) ([a150289](https://github.com/copick/copick-web/commit/a150289cc03b4c5259cce438cba828919f9dbda0))


### Continuous Integration

* set up Dependabot, with a server uv.lock ([#43](https://github.com/copick/copick-web/issues/43)) ([0f0dc7d](https://github.com/copick/copick-web/commit/0f0dc7d68b6c9500c0f3c93217c600957ce5839f))

## [0.1.4](https://github.com/copick/copick-web/compare/server-v0.1.3...server-v0.1.4) (2026-10-14)


### Features

* multi-tenant with embrella integration ([#10](https://github.com/copick/copick-web/issues/10)) ([5cbd935](https://github.com/copick/copick-web/commit/5cbd935dbd6002fa98936989e0542088c8042c41))

## [0.1.3](https://github.com/copick/copick-web/compare/server-v0.1.2...server-v0.1.3) (2026-10-08)


### Features

* multi-panel viewer, filaments, instance and panoptic segmentations ([#20](https://github.com/copick/copick-web/issues/20)) ([ff48363](https://github.com/copick/copick-web/commit/ff48363349f6b523801bd5c19866ab90de189873))
* reload the project from the sidebar ([#22](https://github.com/copick/copick-web/issues/22)) ([05d043d](https://github.com/copick/copick-web/commit/05d043d08db674e807895311249ec78b102380c5))
* serve under any URL prefix, set at runtime ([#26](https://github.com/copick/copick-web/issues/26)) ([bb77a09](https://github.com/copick/copick-web/commit/bb77a09d631562e2e1a98c6ce3bddfbec30d7ef9))

## [0.1.2](https://github.com/copick/copick-web/compare/server-v0.1.1...server-v0.1.2) (2026-07-24)


### Features

* containerize app ([#4](https://github.com/copick/copick-web/issues/4)) ([1b57cb4](https://github.com/copick/copick-web/commit/1b57cb40e51ce6553f47ea896802725e31e850bc))

## [0.1.1](https://github.com/copick/copick-web/compare/server-v0.1.0...server-v0.1.1) (2026-02-25)


### Features

* Particle picking! ([26113f8](https://github.com/copick/copick-web/commit/26113f8257592c57df5f01444e4b6064c2f0ae13))


### Bug Fixes

* add missing files for particle picking. ([821f7aa](https://github.com/copick/copick-web/commit/821f7aa6f43cfea4aa2e7db111d5ff5098b76ff9))
