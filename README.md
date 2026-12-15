# YouTube Scroll Mini Player

🌐 **English** | [Bahasa Indonesia](README.id.md)

A Chrome extension (Manifest V3) that turns the YouTube video into a **floating mini player** when you scroll down (for example, to read comments), so the video stays visible and keeps playing.

Unlike the browser's built-in Picture-in-Picture, this mini player only appears **inside that YouTube tab**. There is no separate window, and it is not visible when you switch to another tab.

<!-- Add a screenshot / demo GIF here, for example:
![Demo](docs/demo.gif)
-->

## Features

- The mini player appears automatically when the video scrolls out of view, and returns to its original place when you scroll back up
- Only active in that YouTube tab (not the browser's native PiP)
- Draggable: grab the mini player and move it anywhere, and it snaps to the nearest screen edge when you let go; the motion is smooth with a subtle jelly wobble
- Resizable from any of the four corners by dragging the corner handle, with the 16:9 aspect ratio preserved
- Your last size and position are remembered and reused on the next video
- `↑` and `×` buttons (shown when hovering the mini player) to jump back to the video, or pause and close it
- Works with YouTube's in-app navigation (SPA) without needing a page refresh
- Fullscreen mode is not affected
- No dependencies and no build step, just plain JavaScript and CSS

## Installation

The extension is not on the Chrome Web Store yet, so install it manually:

1. Clone or download this repository

   ```bash
   https://github.com/aziziabduls/yt-mini-player.git
   ```

2. Open `chrome://extensions`
3. Turn on **Developer mode** (top right)
4. Click **Load unpacked** and select the `yt-mini-player` folder
5. Open any YouTube video and scroll down

Works on Chromium-based browsers that support Manifest V3 (Chrome, Edge, Brave, and similar).

## Usage

| Action | Result |
| --- | --- |
| Scroll past the video | The video becomes a mini player in the bottom-right corner |
| Scroll back to the top | The video returns to its original position |
| Drag the mini player | Moves it; release near a screen edge to snap to that edge |
| Drag any corner of the mini player | Resizes it from that corner (hover over it first so the handle shows up) |
| Hover over the mini player | Shows the `↑` and `×` buttons |
| Click `↑` | Smooth-scrolls back to the video |
| Click `×` | Pauses the video and closes the mini player |

After closing the mini player with `×`, it only activates again once the video has been fully visible and then scrolls out of view once more.

## How it works

No new video element or iframe is created. The extension only changes how YouTube's own `#movie_player` is displayed:

1. An `IntersectionObserver` watches the player area (`#player`). The mini player activates when less than 25% of the player is visible **and** the page has been scrolled past it.
2. `#movie_player` gets the class `ysmp-mini`, which makes it `position: fixed` in the bottom-right corner. The original area's height is locked so the page layout doesn't jump. Dragging the player updates `--ysmp-x` / `--ysmp-y` CSS variables, and on release the position is snapped to the nearest edge (within 56px).
3. The video size and bottom controls are forced to follow the mini player's size via CSS, and a `resize` event is dispatched so YouTube's player recalculates its layout.
4. All ancestors of the player get a raised `z-index` (100) while in mini mode, so the mini player isn't covered by the recommended-videos sidebar. The value stays below YouTube's masthead (2020).
5. The `yt-navigate-finish` event is used to reset state when switching videos, since YouTube is a single-page app.

The mini player's size and position are stored with `chrome.storage.local` (the `storage` permission).

## Customization

| What to change | Where |
| --- | --- |
| Threshold for when the mini player appears (default 25%) | `RATIO` constant in `content.js` |
| Initial width (default 400px) | `miniWidth` in `content.js` and the `--ysmp-w` fallback in `content.css` |
| Minimum / maximum width | `MIN_W` and `maxWidth()` in `content.js` |
| Position (default bottom-right) | `right` and `bottom` fallbacks in `content.css`; the player is freely draggable and remembers its spot |
| Distance from the screen edge and edge-snap threshold | `EDGE` and `SNAP` constants in `content.js` |
| Appearance (radius, shadow) | the `#movie_player.ysmp-mini` block in `content.css` |

If you change `EDGE`, keep it in sync with the `right` / `bottom` fallback in `content.css`.

## Project structure

```
yt-mini-player/
├── manifest.json   # extension config (MV3)
├── content.js      # logic: observer, mini mode, resize, control buttons
├── content.css     # mini player styling, resize handle, buttons
├── README.md       # documentation (English)
└── README.id.md    # documentation (Bahasa Indonesia)
```

## Limitations

- The extension relies on YouTube's DOM structure and CSS classes (`#movie_player`, `.ytp-chrome-bottom`, and others). If YouTube changes them, the mini player styling may need adjusting in `content.css`.
- Only works on `/watch` pages. Shorts and embeds are not supported.

## Troubleshooting

**The mini player doesn't appear**
Reload the extension in `chrome://extensions`, then refresh the YouTube tab. Content scripts are only injected when the page loads.

**The mini player is covered by another element**
This is usually caused by a new stacking context introduced by YouTube. Inspect the ancestors of `#movie_player` in DevTools and add their selector to the `.ysmp-lift` rule in `content.css`.

**The video controls look broken**
YouTube's control class names may have changed. Check the `.ytp-chrome-bottom` rule in `content.css`.

## Roadmap

- [x] Drag to move the mini player (snaps to the nearest screen edge)
- [ ] Corner position options (all 4 corners)
- [ ] Option to only activate while the video is playing
- [ ] Options page for size and threshold
- [ ] Firefox support

## Contributing

Issues and pull requests are welcome. For larger changes, please open an issue first so it can be discussed.

## License

[MIT](LICENSE)