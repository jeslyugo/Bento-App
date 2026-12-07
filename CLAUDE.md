# Bento — brief

A small web app that turns a handful of pictures into a designed bento grid, ready to post or drop into a slide.

## Who it is for
Designers, makers and small businesses who want to show several pieces of their work in one post or slide that looks designed, not dumped.

## What it does
1. Drop pictures and short video clips in.
2. Bento lays them out as a bento grid by itself.
3. Shuffle until it looks right.
4. Add a title and a number.
5. Download at the right size for a post or a slide.

## What is in it
**Pictures**
- Drop as many pictures and video clips as you like (drag and drop, or pick files). Clips play silently, on a loop, in their boxes. MP4, MOV and WebM up to 400 MB.
- Or load a sample set, drawn in the browser (no image files shipped).

**Layout**
- Made to fit: tall pictures get tall boxes, wide pictures get wide boxes.
- **Shuffle** moves boxes to new places with a smooth glide — never a jump.
- Drag one box onto another to swap them.
- **Tap a box to edit it:** make it wider, narrower, taller or shorter in grid steps (the other boxes make room, so there are never gaps), go back to automatic size, leave it out of the grid, or delete the picture (asks before deleting). Title and number boxes get an Edit text button instead of Delete.
- **Choose which pictures go in:** upload as many as you like and tap thumbnails in Pictures to put each one in or leave it out (for example, 5 of 10).
- **Layouts** in a panel on the left (a tab on smaller screens), each previewed live with your own pictures: Made to fit (the default), Hero, Even, Columns, Rows and Mosaic. Shuffle moves pictures around inside the chosen layout.
- One **title box** and one **number box** (a big number plus a short label, e.g. "12 screens"), living in the same grid as the pictures.

**Format and style**
- Four sizes: 1:1, 4:5, 9:16, 16:9.
- Gap and corner roundness controls.
- Background: a colour, a gradient, or grain.

**Motion**
- **Gentle drift** (a switch in Style, off by default): boxes float a few pixels on a slow 6-second loop. It plays in the app and in the MP4; the PNG stays still.
- On page open, boxes settle in one by one.
- With "reduce motion" set on the device, they simply appear (this applies to Shuffle and swap too).

**Output and saving**
- Download as a sharp PNG at twice the size.
- Download as an **MP4 video** (H.264, 30 fps, no sound) at the post's own size: 1080 wide, or 1920 × 1080 for a slide. Its length follows the longest clip (up to 20 seconds), or 6 seconds when there are no clips.
- Work is saved in the browser, so a refresh never loses it.

## What to leave out
- Splitting boxes by hand (the Width and Height steppers resize a box; they never split one)
- Dragging gaps or edges to resize
- Sign-in
- A database
- Templates (ready-made designs with their own text, colours or pictures). Layouts that only arrange your own pictures are in, see above.
- Sound in the MP4 (clips play muted)

## Done when
On a phone: drop five pictures, shuffle twice, add a title, and download a sharp 4:5 picture worth posting today.

---

## Build rules
Every change to this app follows these rules.

1. **Plain HTML, CSS and JavaScript** in this folder. No framework, no build step, nothing to install. It must deploy to Vercel as a static site as-is.
2. **The download is drawn on a canvas**, so the PNG matches the screen and stays sharp (rendered at 2x).
3. **Pictures never leave the browser.** No uploads, no servers, no third-party image services.
4. **Lucide icons** for every icon.
5. **Hide every scroll bar** (scrolling still works where needed).
6. **Share metadata:** the page has a title, a short description, and a preview picture for when the link is shared (Open Graph and Twitter card tags).
7. **Looks like a real product, not a template.** Use the frontend-design and fable-micro-interactions skills when designing and building.
8. **Never add** sign-in or a database. (Video clips and the MP4 download were added on 6 Dec 2026 at the owner's request.)
13. **Video is drawn, not recorded.** Each MP4 frame comes from the same drawing code as the PNG, encoded in the browser with WebCodecs and packed by `vendor/mp4-muxer.js` (a bundled file, nothing to install). Clips and pictures never leave the browser.
9. Respect `prefers-reduced-motion` everywhere.
10. Mobile first: the "done when" test above runs on a phone.
11. **Follow DESIGN.md**, the Bento design system: its colours, type (Outfit, with JetBrains Mono for readouts), radii, spacing, components and voice. Lime marks only the one next action or the selection. If a change needs something the system doesn't have, add it to DESIGN.md first.
12. **Layout: Split Studio** (chosen 6 Dec 2026). The bar holds the logo, the four sizes and Download PNG. Layouts sit in a panel on the left on wide screens. The grid sits in a rounded tray with Shuffle and Add pictures under it; when a box is selected, its toolbar takes their place. A side panel has Pictures, Layout, Text and Style tabs, with the download size at the bottom. On a phone the sizes drop under the bar and the panel becomes a sheet that opens from its tabs.

---

## Files
- `index.html`: page structure and share tags (title, description, `og.png`)
- `styles.css`: all styling, with the design system's tokens as CSS variables at the top; scroll bars hidden globally; reduced-motion rules at the end
- `app.js`: layout engine, shuffle, drag-to-swap, text boxes, backgrounds, PNG export, saving
- `icons.js`: Lucide icons, inlined (ISC licence)
- `vendor/mp4-muxer.js`: packs encoded frames into an MP4 file (MIT licence)
- `fonts/`: Outfit and JetBrains Mono, self-hosted
- `DESIGN.md`: the design system (tokens, components, rules)
- `og.png`: preview picture for shared links (1200 × 630)
- `vercel.json`: static hosting settings

How it works, in short: the grid is a set of cells sized to the chosen format. A random guillotine split fills every cell with no holes, and each picture is matched to the box closest to its own shape. Screen and download use the same numbers (design pixels at 1x), and the PNG is drawn on a canvas at 2x. Title and number boxes are drawn on screen with the same canvas code as the download, so they match exactly. Pictures are kept in IndexedDB and settings in localStorage.
