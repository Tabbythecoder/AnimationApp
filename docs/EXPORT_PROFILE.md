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

A single pass of `node tests/perf/matrix.mjs CASE` against 8e60838 and the combined runtime from #3, #14, #17 and #19 produced matching RGBA hashes for A–E. The measurements include machine load and are separate from the 54-layer clip above.

| Case | First frame ms | Warm p50 ms | Warm p95 ms | Peak Node RSS MiB |
| --- | ---: | ---: | ---: | ---: |
| A | 443 → 269 | 2.68 → 2.62 | 3.45 → 2.89 | 165 → 110 |
| B | 1041 → 617 | 1.35 → 1.36 | 1.84 → 1.70 | 216 → 137 |
| C | 2249 → 1457 | 1.08 → 0.93 | 7.42 → 8.42 | 226 → 150 |
| D | 4989 → 3186 | 41.79 → 35.41 | 44.43 → 51.57 | 290 → 233 |
| E | 1958 → 934 | 0.17 → 0.17 | 0.57 → 0.27 | 246 → 196 |

F took 3098 → 2756 ms with 300 frames and ten seconds of AAC. G took 7755 → 7579 ms with 900 frames. Cases C and D had slower warm p95 times. The 500-layer CPU composition still exceeds a 33.33 ms frame budget. Continue profiling nested compositions and backpressure before changing defaults.
