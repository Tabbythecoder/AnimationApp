# AnimationApp user guide

[Installation](downloads.md) · [Character workspace](character.md) · [VFX Studio](vfx.md) · [Detailed Vietnamese manual and CLI examples](guide.vi.md)

## Create a project

Choose **New Project**, then pick a canvas. Cinematic starts at 1920 × 1080, Motion Manga at 1080 × 1080 and Shorts at 1080 × 1920. Set the frame rate, duration and background before animating. Dropping PNG, JPEG or WebP artwork on Home uses the first image's dimensions.

![AnimationApp Home with project templates and recent projects](images/home.png)

Use **Ctrl+S** to save or **Ctrl+Shift+S** to save a copy. Desktop folder projects store `scene.json` beside `assets/`. Move the entire folder. Older JSON projects with embedded images still open directly. Keep older assets for backup recovery. The browser version stores local saves in the current profile. Choose **File → Download JSON** for a portable copy.

## Animate a drawing

1. Start with **Learn → Practice** or import your own image. Use the [character workflow](character.md) to separate parts and check joints.
2. Open **Animation**. Select a layer and a channel, then press **K** at the start of the move. Set initial keys on both X and Y for diagonal movement.
3. Move the playhead, then drag the layer or change its value in the Inspector. Ctrl-click several keys to move them together.
4. Use **Easy Ease** to soften a stop. Open **Velocity** to adjust the outgoing and incoming slopes. At the first key of a segment, use **Exit speed** and **Arrival speed** for precise values.
5. Choose **File → Import audio**, reselect the moving layer and try **Sync Y**. It responds to sudden changes in volume, including vocals. Listen back and move any misplaced accents.

## Playback and export

Under **Settings → Performance**, set **Preview size** to **Auto** for dense scenes. Playback and timeline scrubbing can drop to a lower resolution. Pause playback or release the pointer to restore full size. Masking stays at full resolution. Export size and frame rate are independent.

**RAM preview (MiB)** starts at zero. Raise it for repeated playback and use **Clear cache** to release saved frames. **Mask workers** supports one or two workers. The performance overlay reports drawing time and estimated cache use. WebGL statistics apply to Layer Preview.

Pause in **Animation** with all layers visible and set a positive RAM budget. Choose **Cache Work Area** or select at least two distinct key times and choose **Cache selected keys**. The green bar marks prepared frames. Preparation stops at the memory limit or 256 frames. Nested compositions are eligible when their images are loaded. Pins, mattes and unloaded images are skipped. Use **Clear RAM preview** to release frames.

On desktop, run **Settings → Export → Check encoders**. Start with Balanced on CPU. If a hardware encoder fails, retry on CPU. Master with CPU H.264 uses CRF 0 and YUV 4:4:4, which some players cannot display. Color conversion can affect the result.

Choose **Export → Work Area MP4** to render up to, but excluding, the end marker. Use **Render MP4** for the full video. Each job takes a snapshot, so later edits apply to future exports. You can queue three more videos. Wait for completion or cancel pending jobs before quitting.

For a silent overlay, use **Export → Render transparent WebM** or **Work Area transparent WebM**. See [VFX export](vfx.md) for background and playback details.

## Command line

From a [source checkout](development.md), export an embedded project with `./manga render scene.json output.mp4`. Use `./manga live sessions` to list active Live sessions. The [Vietnamese reference](guide.vi.md) includes masking, presets, retiming, compositions and optional tools.
