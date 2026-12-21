# Export performance on Linux

[Issue #11](https://github.com/Tabbythecoder/AnimationApp/issues/11) tracks FFmpeg time and memory. The editor streams RGBA frames through one process. A 300-frame 1920 × 1080 clip sends 2.32 GiB through the pipe even when the renderer reuses a static frame.

## Reproduce

Use a local project, a ten-second 48 kHz WAV and a fresh Node process for each run. Keep source files outside Git. The profiler requires Linux, system FFmpeg and ffprobe.

```sh
node tests/perf/profile.mjs PROJECT WAV
node tests/perf/profile.mjs PROJECT WAV h264_nvenc
```

The second command requires a functioning NVENC device and driver. The script measures one cold export, checks video frames and audio duration, hashes the file and removes the temporary output. For an independent RGBA hash, use `node tests/perf/stream.mjs PROJECT WAV OUTPUT.mp4` with a fresh output path.

## Ten seconds with audio

Linux, 54 layers, 30 FPS, 1920 × 1080, unchanged H.264 CPU settings. Medians of three interleaved runs per revision. Process-tree RSS sampled every 150 ms includes Node and FFmpeg, can count shared pages twice and can miss short spikes.

| Measurement | 8e60838 | Integrated renderer from #17 and #19 |
| --- | ---: | ---: |
| Total export (ms) | 3465 | 3176 |
| Frame generation (ms) | 1261 | 911 |
| Time waiting for writes (ms) | 2069 | 2021 |
| Peak process-tree RSS (MiB) | 575 | 521 |

All six MP4 files were byte-identical. Each contained 300 frames and 10.000 seconds of AAC. In a separate instrumented run, FFmpeg reported 1.924 seconds of elapsed time, 5.991 seconds of user CPU and 0.743 seconds of system CPU. The encoder and renderer run concurrently. FFmpeg wall time includes input waits. Adding it to the pipe time would double-count work.

Direct AVIO with a 32-byte probe took 3189 ms at 513 MiB. Moving from two filter threads to one or four gave no consistent improvement in a separate sweep. Keep the default pipeline and quality settings. A bounded raw input queue flag was rejected by this FFmpeg version.

## Hardware encoder check

System FFmpeg successfully encoded the same clip on an RTX 3050 Laptop GPU. H.264 NVENC took 2164 ms at 563 MiB peak RSS and HEVC NVENC took 2423 ms at 534 MiB in single trials. SSIM against the decoded CPU H.264 export was 0.998906 and 0.998686 respectively. Hardware quality controls differ from CPU CRF. These trials do not establish a speedup at equal quality. The bundled Linux FFmpeg reported only libx264 and libx265. GPU encoding remains optional.

## Integrated regression check

Medians of three passes of `node tests/perf/matrix.mjs CASE` against 8e60838 and the combined renderer from #3, #14, #17 and #19 produced matching RGBA hashes for A–E. These runs predate #26 and include variations in machine load. Each CPU case measures one cold frame and 29 warm frames. The p99 here is the slowest warm frame.

| Case | First frame ms | Warm p50 ms | Warm p95 ms | Warm p99 ms | Peak Node RSS MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| A | 479 → 269 | 2.74 → 2.66 | 4.44 → 2.89 | 5.56 → 3.13 | 179 → 113 |
| B | 1041 → 617 | 1.35 → 1.36 | 1.84 → 1.70 | 2.75 → 2.07 | 204 → 139 |
| C | 2249 → 1423 | 1.06 → 0.93 | 7.42 → 9.10 | 11.69 → 12.07 | 226 → 153 |
| D | 5540 → 3186 | 42.79 → 26.86 | 54.97 → 29.86 | 75.42 → 45.68 | 290 → 235 |
| E | 1434 → 934 | 0.13 → 0.17 | 0.54 → 0.27 | 1.36 → 0.40 | 273 → 196 |

F took 3155 → 2756 ms with 300 frames and ten seconds of AAC. G took 7755 → 7579 ms with 900 frames. Case C had a slower warm p95. The 500-layer CPU composition still exceeded a 33.33 ms frame budget at p99. Pipe wait for G increased from 6492 to 6671 ms.

## Nested composition reuse · #26

The old draw comparison rejected every clipped operation. A static background inside a composition disabled prefix reuse even when only an independent title moved. The shared comparison in `src/composite.js` now checks the dimensions and world transform of every ancestor clip. A counter-translated child can remain still while its parent's clip moves. The regression in `tests/quality.mjs` checks this against a full redraw. Mutable pins, mattes and paint operations still take the conservative path.

Run `node tests/perf/nested.mjs` and add `full` to bypass caching. This synthetic case uses a single shared translucent sprite across 100 clipped layers with a moving foreground at 1080p. Across three runs each, warm p50 dropped from 59.47 to 1.07 ms, p95 from 70.66 to 2.33 ms and p99 from 74.07 to 3.06 ms. The median first frame increased from 53.61 to 81.16 ms and peak Node RSS rose from 81.7 to 89.0 MiB to retain the background. All 60-frame RGBA sequences matched the uncached reference. This case isolates CPU composition. Moving every clip or including encoding will change the benefit.

The browser stage and pre-render path share a memory estimate for canvas pixels, draw records, clip geometry and mesh rows. The headless frames test verifies a cached nested frame, changes its parent bounds, then compares the result with a cleared stage.
