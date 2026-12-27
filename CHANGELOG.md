# Changelog

## Unreleased

### Transparent WebM export · #38

- Export a full composition as VP9 WebM with alpha using the bundled FFmpeg build. Audio is omitted; MP4 remains the audio export path.
- Check the actual VP9 alpha encode path before opening the save dialog.
- Package VP8/VP9 encoding and the WebM muxer for Linux and Windows builds.

### [Manga panels and VFX media](https://github.com/Tabbythecoder/AnimationApp/issues/34)

- Split panels, grow seeded cracks and animate displacement with image textures.
- Import supported static SVG shapes as PNG and preserve tagged VP8/VP9 WebM transparency on desktop.
- Reuse decoded overlay textures during CPU export within a bounded cache.

### [VFX Studio](https://github.com/Tabbythecoder/AnimationApp/issues/30)

- Animate per-layer effects and adjustments with timeline keys, masks and reusable presets.
- Import PNG sequences, video overlays and 3D color LUTs. See the [VFX guide](docs/vfx.md) for limits.
- Reuse unchanged background effects in preview and CPU rendering.
- Isolate nested adjustments and align overlays with the composition transform.
- Preserve individual frame durations when importing animated WebP.
- Decode lower resolution video previews with a bounded cache. Exports retain the original video resolution.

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
