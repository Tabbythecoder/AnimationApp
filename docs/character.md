# Character workspace

## Setup progress

Expand **Setup progress** in Character to see ten steps for the current character. You can use manual selection without running analysis. Pending masks and joint proposals need review. A missing source or a conflicting cut shows an error. After inspecting the exposed background, choose **Mark fill reviewed**. A new cut from that source or a Paint or Clone stroke reopens the affected reviews.

Mesh progress covers all accepted parts. A partial set needs review even when only some parts need a mesh. Applying the trial records the layer and rotation key times. Deleting a key or changing a parent reopens the corresponding check. The latest trial stays temporary until applied. Older projects can show unrecorded milestones as pending. These checks do not certify joint quality or fill missing pixels automatically.

Live `character-inspect` includes `progress` keyed by `analyze, select, separate, review, fill, generate, edit, mesh, test, apply`. Values are `pending`, `review`, `done` or `error`. Processing and command failures appear in the editor only.

## Separate the artwork

Select the source layer and choose **Character → New character**. Name the character. Use **Source** to return to the original image.

**Analyze character** finds disconnected ink or alpha regions. Basic, Standard and Advanced suggest up to 4, 8 and 16 regions respectively. A connected drawing may yield a single region. For finer control, choose **Separate parts**, draw a mask and select **Add to character**.

In **Review layers**, compare the colored overlay with the original. Rename parts, assign roles and reorder overlaps. The first accepted region owns overlapping pixels. Use **Update part** after editing a mask. Choose **Accept**, **Accept visible** or **Accept all**. Reset clears pending proposals.

Several characters can have pending proposals on the same image. Accepting a part keeps other reviews current if their masks claim none of its pixels. If any mask for another character overlaps the cut, including a hidden mask, the editor keeps that review for inspection and blocks acceptance. Reset the affected review and propose again.

## Check the rig

1. Choose **Generate rig** and inspect each parent and pivot. Place a forearm pivot at the elbow and parent it to the upper arm.
2. Select **Apply rig**, then **Edit rig** for further changes. Run **Check gaps** at several poses. It checks only the current frame.
3. Use **Fill missing areas** to open Paint and repair exposed areas with Paint or Clone.
4. Select a layer and rotation angle. **Test animation** previews a copy in memory. **Apply animation** writes three rotation keys. Move to an empty range if existing keys overlap.

## Live commands

Use `./manga live sessions` from a source checkout. For an installed editor, add `--installed` after `live`. Select a window with `--session UUID` when needed. Read the latest state after a conflict before resubmitting a change.

| Task | Commands after `./manga live` |
| --- | --- |
| Inspect layers | `list`, `source @L image.png`, `canvas view.png` |
| Create and inspect | `character-create L "Name"`, `character-list`, `character-inspect C` |
| Review masks | `propose-parts C parts.json`, `review-parts C`, `accept-parts C P` |
| Review joints | `propose-rig C`, `inspect-rig C`, `apply-rig C` |
| Preview motion | `test-rig C L`, `inspect-motion C`, `apply-motion C` |

Replace L, C and P with the layer, character and part IDs. See the [Vietnamese protocol reference](character.vi.md) for JSON examples and limitations.
