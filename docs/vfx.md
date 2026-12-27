# VFX Studio

Start with **Learn → VFX Studio → Practice** or open a project. Work on a copy if you also use an older editor. This build reads older projects, but older builds cannot render these effects or read their animation channels.

## Light an eye

1. Select the eye image and open **VFX**. Hover **Eye Glow** for a temporary preview. Click to add it to the selected image.
2. Use **Pick on canvas** to place its center. To follow a joint, choose **Timing, links & mask → Anchor** first, then pick the center. This uses the existing transform hierarchy.
3. Select **intensity**, click the diamond, advance the timeline and change the value. The second value creates another key on the same channel. Use **Graph** or **Velocity** to adjust the transition.
4. Add **Eye Trail** for a moving eye. The trail samples past poses, so you can scrub backward without warming up a simulation.
5. Use the visibility button to compare one effect, **S** to isolate it, or **Bypass** to compare the full stack. Drag effect titles to reorder. The menu on each title lets you copy, duplicate, reset parameters or delete the effect.

## Work across layers

Choose **+ Adjustment** to affect the layers underneath. Move the adjustment below text to keep lettering sharp. Use the **Mask** control to restrict an effect to the inside, outside or edge of the original alpha. The **Alpha** menu can reference another image. Set start, end and fades in milliseconds. End is exclusive.

For an ink drawing, use **Outline** on a cutout with transparent margins. **Gaussian Blur** approximates a Gaussian with three box passes. Both blur modes account for transparency. **Turbulent Displace** uses a seed and timeline time. Set amount to zero to restore the original geometry. Choose **Black & White Invert** to produce an inverted monochrome image.

## Compose a manga panel

- **Comic Split Screen** draws a diagonal gutter through the point you pick. Animate **offset** to slide the two halves past one another. For two different images, put one above the other and select **Left** or **Right** on the upper image. The other side becomes transparent. A direction of 0 gives a vertical cut.
- **Screen Crack** grows from the selected point. Key **growth** from 0 to 100 over a few frames. Adjust **branches**, **length** and **chaos** for the shape. Keep **seed** fixed to make the fracture hold its shape while it grows.
- **Displacement Map** takes an image or image sequence. Red shifts the horizontal source sample and green shifts the vertical sample. A value of 128 is neutral. Transparent pixels and areas outside the map leave the image in place. Set **shiftX** and **shiftY** in source pixels and **zoom** in percent. Use **Replace source** to swap the texture while keeping its keys.

## Bring your own material

Use **Import VFX** or drop files onto the library. All decoding happens locally.

| Input | Handling |
| --- | --- |
| Static SVG | Paths, groups, basic shapes and internal gradients with presentation attributes. Give a viewBox or pixel dimensions. Up to 2 MiB, 4096 elements and 16 MP. Import rasterizes once to PNG. Convert text to outlines before import. Scripts, external resources, CSS, filters, animation and embedded images are unsupported. |
| PNG, still WebP | One image or a sequence ordered by filename numbers. Up to 300 frames, 16 megapixels per frame and 24 MiB of encoded media. |
| Animated WebP | Drop one file at a time. Import needs a browser with WebCodecs WebP decoding. The editor stores PNG frames and their original durations in milliseconds. A clip may contain up to 300 frames, 16 MP per frame, 10 minutes and 24 MiB of encoded PNG data. |
| GIF, MP4, MOV, WebM | Desktop FFmpeg decodes four frames per request. Up to 24 MiB, 10 minutes and 4 megapixels per frame. Available codecs depend on the installed build. Audio is ignored. The bundled decoder preserves tagged VP8 and VP9 WebM alpha. Source checkouts need FFmpeg with libvpx for these clips. |
| 3D LUT | One standard .cube file up to 12 MiB. Grid sizes 2–65, input domain 0–1. RGB samples are clamped to 8-bit values. Adjust opacity for a weaker grade. |
| Presets | Save through the effect menu or **Save stack**. **My Presets** stores local copies. Export .aafx or .aafxpack for use on another machine. Only share embedded artwork you can redistribute. |

**Overlay** supports alpha, removing black, luma and chroma keys. Set frame rate, playback rate, trim, reverse and loop in Effect Controls. Animated WebP uses the original timing. Use **rate** to change its speed. Turn off **Fit to comp** to position an overlay locally. Use **Replace source** to retain parameter keys. A folder project stores media under assets. Move the entire folder when transferring the project.

## Preview and export

Use **Export → Work Area MP4** to check motion and masks before a full export. Preview and export share the CPU effect code. Lower preview resolution affects sampling, especially for fine lines. Check at full size before final output. During a video seek, the overlay may appear after the decoder returns. Effects that sample history, particles and video use the current timeline time. The renderer only reuses an unchanged background when it can match the effect values and transforms.

Effects attach to image and adjustment layers. For a nested composition, edit its images inside the composition. An adjustment inside a nested composition affects the layers below it in that composition. Parent artwork stays outside the grade. The group opacity applies once, including at translucent edges. Compositions without adjustment layers retain the previous rendering path.

On desktop, lowering preview resolution can also reduce video overlay decoding output. The editor uses half, quarter or eighth size when both source dimensions divide evenly. It may read a full batch first to discover the dimensions. Full preview and export use the original media. **Clear RAM preview** also clears prefetched video frames. The preview cache and each CPU render reader separately budget up to 64 MiB for encoded batches. The budget excludes active frames, decoded images and FFmpeg memory.

Choose **Export → Render transparent WebM** to make a VP9 overlay with alpha. This uses the bundled FFmpeg encoder and checks the actual alpha encode path before opening the save dialog. It renders the full composition at the project export size and omits the composition background color; add an image layer if the background should remain visible. Audio is omitted; use MP4 when the soundtrack must be included. VP9 alpha support varies by player, browser and decoder, so check the file in its target application. The encoder uses CPU and does not use the selected H.264/H.265 hardware encoder. Existing MP4 export is unchanged. Automatic object tracking and GPU effect shaders are unavailable.
