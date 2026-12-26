# Changelog

`@naviyra/blockly-field-flydown` starts at 1.0.0. The 3.0.0 entry below, and its
mentions of 2.0.0, use this plugin's earlier version numbering.

## Unreleased

### Changed

- Replaced the code derived from MIT App Inventor's
  `@mit-app-inventor/blockly-block-lexical-variables` (Apache-2.0) with a new
  implementation. Versions up to 1.1.2 contain that code
- The flydown's colours are SVG attributes, so your own CSS can override them
- Hovering a field whose flydown is already open no longer rebuilds it

### Removed

These were undocumented:

- `workspace.getFlydown()` and `workspace.flydown_`
- The `blocklyFieldFlydownField`, `blocklyFieldFlydownFlydown` and
  `blocklyFieldFlydownScrollbar` CSS classes, now `naviyraFlydownField`,
  `naviyraFlydown` (with `naviyraFlydownPanel` inside) and `naviyraFlydownThumb`
- The `--flydown-bg-color` CSS variable
- The `fieldCSSClassName` and `flyoutCSSClassName` field properties

`FieldFlydown.Flydown`'s constructor now takes a workspace instead of options.

## 1.1.2 (2026-12-11)

### Added

- Scrollable flydowns: set `FieldTextInputWithFlydown.MAX_HEIGHT`, or
  `maxHeight` per field (`setMaxHeight()` or JSON), to cap the height. Longer
  contents scroll with the mouse wheel, a draggable scrollbar, or keyboard focus

## 1.1.1 (2026-11-29)

### Fixed

- Flydown blocks no longer stack on top of each other on Blockly 13.5.0, which
  moved block positioning into `Flyout.reflow()`
- Right-to-left workspaces keep the blocks inside the flydown
- Opening with Alt+Down no longer shifts the flydown contents sideways

## 1.1.0 (2026-11-29)

### Added

- Touch and pen: long-press the field to open its flydown
- Keyboard: Alt+Down on a focused field opens the flydown, Escape closes it
- TypeScript declarations

### Fixed

- `xmlData` and `displayLocation` in JSON block definitions are no longer dropped
- Field text is XML-escaped, and `$` sequences stay literal, in `{{text}}`
- Fields use their own workspace's flydown instead of the main workspace's, and
  no longer throw on dispose when there is none
- A pending hover is cancelled when its field is disposed

## 3.0.0 (earlier numbering)

Peer dependency bump: Blockly **12.x → 13.x**. Flydown interaction is intended to match 2.0.0.

### Preserved (same as 2.0.0 / Blockly 12)

- Hover-to-open, timeout, `mouseout` cancel, and `hideChaff` dismiss
- Flydown position, rounded path, block-tinted background CSS
- Custom `reflow` sizing (popup width/height, RTL shift)
- `position()` no-op (not docked to the toolbox edge)
- `autoHide` always closes this flydown (including `onlyClosePopups === true`), because it is a field popup, not the workspace toolbox flyout
- Toolbox flyout, trash, and main-workspace drag remain core Blockly’s responsibility
- Auto-close after a block is dragged out of the flydown (restored: v13 `BlockDragStrategy` no longer hides the flyout; we hide on target-workspace `BLOCK_CREATE` when `autoClose` is true)

### Custom methods kept on purpose

These were already unused on Blockly 12 (core had already renamed or moved the hooks). They are **not deleted**, so behavior cannot change by removing them:

- `onMouseMove_` — not on the v13 `Flyout` prototype
- `placeNewBlock_` — not on the v13 `Flyout` prototype; live clone/place is `BlockDragStrategy`
- `reflow`’s `block.flyoutRect_` branch — flyout mats were removed in core; the guard is a no-op

`placeNewBlock_` now uses `getToolbox()` when `toolbox_` is missing so the method would not throw if something called it. That path is still not used for drags.

### Cannot match Blockly 12 exactly (core, not this plugin)

| Area | Why |
| --- | --- |
| Keyboard navigation | Built into Blockly 13 by default. `show()` focuses flyout contents and sets ARIA. Mouse open/close is unchanged. |
| Drop position from the flydown | Already used core’s private `positionNewBlock` on v12 (`Flydown.placeNewBlock_` never ran). v13 uses `BlockDragStrategy.positionNewBlock` (screen ↔ workspace mapping). We did **not** wire the unused XML clone path, because that would change today’s drop, not preserve it. |
| Field keyboard/ARIA | Core `FieldInput` now has focus/ARIA hooks. In that release this field was still mouse-only (`mouseover` / `mouseout`). |

### Other

- `blockly` peer/dev dependency: `^13.0.0` (dev pins `^13.2.1`)
- `@blockly/dev-scripts` / `@blockly/dev-tools` aligned to 13.x releases
- `browserslist`: dropped IE 11 (Blockly 13 requires Safari 15.4+)
- Package renamed to `@naviyra/blockly-field-flydown` (GitHub repo: `Rainbowmarket/blockly-field-flydown`)
