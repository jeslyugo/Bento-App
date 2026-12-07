<!-- Bento design system. Live version with tokens and components: https://claude.ai/artifact/2vk5gpPkasVYoKZYfVru2F -->

# Bento

Bento lays out a maker's work as a bento grid. This system makes the tool look like what it produces: a calm graphite desk, rounded tiles in a modular grid, and one acid-lime voice that always points to the next thing to do.

It was built from five references the product owner chose: the Ulty wallet dashboard, the agrilo agritech phone app, a "Customize section" component sheet, a type-settings panel, and the Wise statistics dashboard. Values were read from those screenshots, so they are close matches, not exact copies of anyone's file.

## Principles

1. **Graphite ground, one lime voice.** Everything sits on `canvas`, `surface-100` and `surface-200`. `lime` is used for one thing per view: the next action (Shuffle, Download), the active tab, or the hero tile. If two things are lime, one of them is wrong.
2. **Tiles, not lists.** Controls and content live in rounded tiles (`radius-lg`) laid out in a grid with `space-2` to `space-4` gaps. The interface is itself a bento.
3. **Big numbers, quiet decimals.** Key figures use `display-xl` or `display` at a light weight. The less important part (decimals, units, "/$2k", "px") drops to `ink-faint`. In Bento this is the number box, the picture count and the export size.
4. **The main action floats.** The primary action is a pill (`radius-pill`, `shadow-float`) floating over the content at the bottom centre, like the Confirm button. In Bento that is Shuffle.
5. **Values in mono.** Anything that changes as you drag (gap, corners, a character count, export pixels) is shown in `readout` (JetBrains Mono) inside a small `surface-300` chip.
6. **A ghost wordmark behind the hero.** On presentation surfaces (empty state, share image, landing), the word "bento" is set huge in `ink` at `ghost-type` opacity behind the stage.
7. **Selection is a lime halo; focus is blue.** A chosen option gets `shadow-lime-glow`. The keyboard focus ring is `focus`, always, so selection and focus never look alike.

## Colour

| Token | Graphite (dark) | Fog (light) | Use |
| --- | --- | --- | --- |
| `canvas` | #111112 | #E6E6E3 | The desk |
| `surface-100` | #1B1B1D | #F3F3F1 | Shell, panels |
| `surface-200` | #242427 | #FFFFFF | Tiles, cards |
| `surface-300` | #2E2E31 | #E8E8E5 | Pressed, inputs, chips |
| `lime` | #DDF247 | #DDF247 | The one action |
| `butter` | #F5E86B | #F5E86B | Soft featured tile |
| `fog` | #E3E3E0 | #D9D9D5 | One pale tile to break a dark grid |

Graphite is the default theme. Fog is the light theme, for people who work on bright backgrounds or want to judge a light export.

Contrast: `ink` and `ink-muted` pass 4.5:1 on `surface-100` and `surface-200` in both themes. `ink-faint` is for 24px and larger only. Lime is never used for text on a light surface.

## Type

One family for words and numbers: **Outfit** (Google Fonts), a geometric sans close to the Gilroy-style faces in the references. **JetBrains Mono** is used only for readouts.

- `display-xl` 88/0.95, weight 300: one hero number per view.
- `display` 56/1, weight 400: stat tiles.
- `title` 28, `heading` 19, `body` 15, `label` 13, `caption` 12.
- `readout` 12 mono: live values in chips.

Sentence case everywhere. No all-caps labels, no tracking-out.

## Shape and space

- Radii step up with size: chips `radius-sm` (10), inputs and icon tiles `radius-md` (16), tiles `radius-lg` (24), sheets `radius-xl` (32), the app frame `radius-2xl` (44), and pills for actions.
- Spacing is on a 4px grid: `space-1` to `space-12`. Tiles in a grid use `space-2`; cards use `space-4` gaps and `space-6` padding.
- Depth comes from surface steps, not borders. Shadows are kept for things that float: pills, the dragged tile and the device on a backdrop.

## Iconography

Lucide icons at a 1.75 stroke. At 18px they sit inside a 36–44px circle (the agrilo callouts) or a `radius-md` square tile (Ulty's Send / Receive). Icons are `ink` on surfaces and `on-lime` on lime.

## Motion

- Tiles move on one glide curve (`cubic-bezier(0.22, 1, 0.36, 1)`, about 600ms) and never jump.
- On a fresh load, tiles settle in one by one, about 60ms apart.
- Presses scale to 0.96. A tile you pick up lifts with `shadow-float` and a lime outline.
- With reduced motion set, everything simply appears.
- **Gentle drift** (optional, off by default): each box floats on two slow sine waves, up to 7 design pixels, looping every 6 seconds and starting from rest so a still frame equals the PNG. Never shown in the app under reduced motion.

## Voice

Plain verbs and sentence case: "Choose pictures", "Shuffle", "Download". An action keeps its name all the way through: "Download" becomes "Downloaded". Empty states tell you what to do: "Drop your pictures here". Nothing apologises.

## Using it in Bento

- **App shell:** `canvas` behind, the stage centred on it, a panel on `surface-100`.
- **Controls:** setting groups are tiles on `surface-200`. Sizes and backgrounds are option cards with a small preview, a `heading` name and a `caption` subtitle.
- **Primary action:** Shuffle is the floating lime pill. Download is a lime button in the top bar.
- **Readouts:** gap, corners and export size are shown in `readout` chips.
- **The exported picture is the user's,** not the system's. Bento's tokens dress the tool. The picture uses the user's own background, gap and corner choices.

## Tokens

```json
{"name": "Bento", "version": 1,
"color": {"themes": [{"id": "dark", "name": "Graphite"}, {"id": "light", "name": "Fog"}],
"tokens": [
 {"name": "canvas", "value": {"dark": "#111112", "light": "#E6E6E3"}, "usage": "The page behind everything: the desk the work sits on. Graphite in dark, soft fog grey in light (from the Wise presentation backdrop)."},
 {"name": "surface-100", "value": {"dark": "#1B1B1D", "light": "#F3F3F1"}, "usage": "App shell and side panels: the device body in the Ulty and Wise references."},
 {"name": "surface-200", "value": {"dark": "#242427", "light": "#FFFFFF"}, "usage": "Tiles and cards sitting on surface-100: option cards, stat tiles, setting groups."},
 {"name": "surface-300", "value": {"dark": "#2E2E31", "light": "#E8E8E5"}, "usage": "Raised or pressed things inside a tile: the selected segment, inputs, chips, icon tiles."},
 {"name": "line", "value": {"dark": "#38383C", "light": "#D2D2CE"}, "usage": "Hairline borders on preview frames, inputs and outlined buttons. Never as a card's only separation; tiles separate by surface step."},
 {"name": "ink", "value": {"dark": "#F2F2EF", "light": "#141415"}, "usage": "Primary text and big numbers on every surface."},
 {"name": "ink-muted", "value": {"dark": "#9D9D99", "light": "#5C5C59"}, "usage": "Secondary text: subtitles under option names, hints, labels. 4.5:1 or better on surface-100 and surface-200 in both themes."},
 {"name": "ink-faint", "value": {"dark": "#77777A", "light": "#8A8A86"}, "usage": "The quiet half of a big number: decimals, units, the '/$2k' after a value. Only at 24px and up (3:1). Never for running text."},
 {"name": "lime", "value": "#DDF247", "usage": "Bento's one voice. Fill for the single next action (Shuffle, Download), the active tab, the hero tile and selected states. Text on it is on-lime. Never as text on light surfaces."},
 {"name": "lime-deep", "value": "#C6DC2E", "usage": "Lime pressed and hover-dark; the darker stop of the hero-tile gradient."},
 {"name": "butter", "value": "#F5E86B", "usage": "A warmer, softer second yellow (from the Wise traffic card) for a featured tile that should not compete with the lime action."},
 {"name": "on-lime", "value": "#131314", "usage": "Text and icons on lime and butter fills (well above 7:1)."},
 {"name": "fog", "value": {"dark": "#E3E3E0", "light": "#D9D9D5"}, "usage": "Pale card that breaks a dark grid (the Bounce Rate tile): use for one tile at most per view, with ink text from the light theme (#141415)."},
 {"name": "on-fog", "value": "#141415", "usage": "Text on fog tiles in both themes."},
 {"name": "focus", "value": "#4C9BFF", "usage": "Keyboard focus ring only (2px, 2px offset). Selection is lime; focus is blue so the two never get confused."},
 {"name": "danger", "value": {"dark": "#FF7A66", "light": "#C8371F"}, "usage": "Remove and error states only: the remove-picture dot, error toasts."}
]},
"type": {
 "fonts": [],
 "families": {"sans": "\"Outfit\", ui-sans-serif, system-ui, sans-serif", "mono": "\"JetBrains Mono\", ui-monospace, \"SF Mono\", Menlo, monospace"},
 "groups": [
  {"name": "Numbers", "family": "sans", "styles": [
   {"name": "display-xl", "fontSize": "88px", "lineHeight": 0.95, "fontWeight": 300, "letterSpacing": "-0.04em", "sample": "$25.632", "usage": "One hero number per view, light weight, decimals in ink-faint."},
   {"name": "display", "fontSize": "56px", "lineHeight": 1, "fontWeight": 400, "letterSpacing": "-0.035em", "sample": "12 screens", "usage": "Stat tiles: the number box, a picture count."}
  ]},
  {"name": "Text", "family": "sans", "styles": [
   {"name": "title", "fontSize": "28px", "lineHeight": 1.15, "fontWeight": 500, "letterSpacing": "-0.02em", "sample": "Customize section", "usage": "Panel and sheet titles."},
   {"name": "heading", "fontSize": "19px", "lineHeight": 1.25, "fontWeight": 500, "letterSpacing": "-0.01em", "sample": "Services 003", "usage": "Option names, tile titles, group labels."},
   {"name": "body", "fontSize": "15px", "lineHeight": 1.45, "fontWeight": 400, "sample": "Drop your pictures and Bento lays them out.", "usage": "Running text and inputs."},
   {"name": "label", "fontSize": "13px", "lineHeight": 1.3, "fontWeight": 500, "sample": "Corner roundness", "usage": "Control labels, tab labels, button text in compact places."},
   {"name": "caption", "fontSize": "12px", "lineHeight": 1.35, "fontWeight": 400, "sample": "3 expanded columns", "usage": "Subtitles under names, hints, file sizes. ink-muted."}
  ]},
  {"name": "Readouts", "family": "mono", "styles": [
   {"name": "readout", "fontSize": "12px", "lineHeight": 1.2, "fontWeight": 500, "sample": "0.120", "usage": "Live values on sliders and counters, in a small surface-300 chip: gap, corners, 4/24 characters, 2160 × 2700."}
  ]}
 ]},
"spacing": {"tokens": [
 {"name": "space-1", "value": "4px", "usage": "Icon to label inside a chip."},
 {"name": "space-2", "value": "8px", "usage": "Gap between tiles in a control grid (font chips, icon tiles)."},
 {"name": "space-3", "value": "12px", "usage": "Inner gap of a segmented control; between label and control."},
 {"name": "space-4", "value": "16px", "usage": "Gap between cards; inner padding of small tiles."},
 {"name": "space-6", "value": "24px", "usage": "Card padding; panel side padding on desktop."},
 {"name": "space-8", "value": "32px", "usage": "Between setting groups; panel top padding."},
 {"name": "space-12", "value": "48px", "usage": "Outer margin around the device or stage on desktop."}
]},
"radius": {"tokens": [
 {"name": "radius-sm", "value": "10px", "usage": "Chips, readout chips, font chips, small icon squares."},
 {"name": "radius-md", "value": "16px", "usage": "Inputs, segmented-control thumbs, icon tiles (Send / Receive)."},
 {"name": "radius-lg", "value": "24px", "usage": "Tiles and option cards."},
 {"name": "radius-xl", "value": "32px", "usage": "Panels and sheets: the 'Customize section' sheet."},
 {"name": "radius-2xl", "value": "44px", "usage": "The device shell / app frame on presentation shots."},
 {"name": "radius-pill", "value": "999px", "usage": "Primary floating actions (Confirm, Shuffle), toggles, callout pills, badges."}
]},
"shadow": {"tokens": [
 {"name": "shadow-float", "value": {"dark": "0 18px 40px -14px rgba(0,0,0,0.7)", "light": "0 18px 40px -16px rgba(20,20,21,0.28)"}, "usage": "Floating pills and the dragged tile."},
 {"name": "shadow-device", "value": "0 40px 80px -30px rgba(0,0,0,0.55)", "usage": "The app frame on a presentation backdrop."},
 {"name": "shadow-lime-glow", "value": "0 0 0 1px rgba(221,242,71,0.55), 0 0 32px -4px rgba(221,242,71,0.35)", "usage": "The selected option card and the active stage; a lime halo, never a thick border."}
]},
"opacity": {"tokens": [
 {"name": "ghost-type", "value": "0.07", "usage": "The giant background wordmark ('bento' behind the stage), as in the Dashboard and agrilo references."}
]}
}
```
