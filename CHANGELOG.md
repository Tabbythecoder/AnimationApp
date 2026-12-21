# Changelog

## Unreleased

### [RAM preview](https://github.com/Tabbythecoder/AnimationApp/issues/13)

- Pre-render the work area or a range of selected keys and see cached frames above the timeline.

### [Video export and playback](https://github.com/Tabbythecoder/AnimationApp/issues/11)

- Queue exports, track progress, cancel jobs and render a work area in the background.
- Check available encoders and preserve the correct AAC duration in short clips.
- Restore changed background regions, find mask keys faster and process masks in parallel.
- Configure RAM preview and display performance statistics.

### [Layered scenes](https://github.com/Tabbythecoder/AnimationApp/issues/9)

- Choose Auto, 33% or 12.5% preview resolution. Auto restores full detail when paused.
- Reuse Puppet Pin surfaces, look up mattes by ID and reduce repeated decoding of transparent PNGs.
- Preserve the frame count during holds. [Measurements](docs/PERFORMANCE_RESULTS.md) include slower exports.

## 0.7.0-preview.1

- Added Home, Projects, Learn, Settings, canvas templates, pinned projects and thumbnails.
- Added portable saves, autosave recovery and asset relinking.
- Added nested compositions, alpha mattes, held mask keys and Puppet Pin.
- Unified desktop and browser icons.
