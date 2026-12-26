/** A floating flyout: a rounded panel of blocks shown at a given point. */

import * as Blockly from 'blockly/core';

const {createSvgElement} = Blockly.utils.dom;

/** Space between the panel's edge and its blocks, in workspace units. */
const PADDING = 8;
/** Thickness of the scrollbar thumb, in pixels. */
const THUMB_SIZE = 6;

let popupCount = 0;

function setAttributes(element, attributes) {
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
}

export class FlydownPopup extends Blockly.VerticalFlyout {
  /**
   * @param {!Blockly.WorkspaceSvg} workspace Where the blocks get dragged to.
   * @param {function(): void=} onHide Called whenever the popup closes.
   */
  constructor(workspace, onHide = () => {}) {
    super(workspace.copyOptionsForFlyout());
    this.onHide = onHide;
    /** Tallest the panel may be, in pixels. Null means no limit. */
    this.maxHeight = null;
    this.anchor = {x: 0, y: 0};
    this.scrollOffset = 0;
    this.contentHeight = 0;
    this.customClass = '';

    workspace.getParentSvg().append(this.createDom(Blockly.utils.Svg.G));
    this.init(workspace);
    this.replaceCoreScrollbar();

    // Dragging a block out leaves a copy on the workspace. Nothing in Blockly
    // 13 closes the flyout it came from.
    workspace.addChangeListener((event) => {
      if (event.type === Blockly.Events.BLOCK_CREATE) {
        this.hide();
      }
    });
  }

  createDom(tagName) {
    const root = super.createDom(tagName);
    root.classList.add('naviyraFlydown');
    // Blockly outlines a flyout that has keyboard focus. Here that would also
    // surround the blocks scrolled out of sight.
    root.style.outline = 'none';

    // Blockly's own background is a path that this class never gives a shape.
    this.panel = createSvgElement('rect', {
      'class': 'naviyraFlydownPanel',
      'fill-opacity': 0.5,
      'stroke-width': 4,
    });
    this.thumb = createSvgElement('rect', {
      'class': 'naviyraFlydownThumb',
      'fill-opacity': 0.8,
      'cursor': 'pointer',
      'width': THUMB_SIZE,
      'rx': THUMB_SIZE / 2,
    });
    this.thumb.style.touchAction = 'none';

    // Hides the blocks that are scrolled out of the panel.
    const clipId = `naviyraFlydownClip${++popupCount}`;
    const clipPath = createSvgElement('clipPath', {'id': clipId});
    this.clipShape = createSvgElement('rect', {}, clipPath);
    root.lastElementChild.setAttribute('clip-path', `url(#${clipId})`);

    root.prepend(clipPath, this.panel);
    root.append(this.thumb);
    this.thumb.addEventListener('pointerdown', (e) => this.dragThumb(e));
    return root;
  }

  /** Blockly's scrollbar fills a whole workspace edge, so this draws its own. */
  replaceCoreScrollbar() {
    const blocks = this.getWorkspace();
    if (blocks.scrollbar) {
      blocks.scrollbar.dispose();
      blocks.scrollbar = null;
    }
    // Keyboard navigation calls this to reveal the block it moves to.
    blocks.scrollBoundsIntoView = (bounds, padding = 10) =>
      this.reveal(bounds, padding);
  }

  /**
   * Fills the popup and shows it with its top left corner at a point.
   *
   * @param {!Blockly.utils.toolbox.FlyoutDefinition} contents
   * @param {number} x Pixels from the left of the workspace's SVG.
   * @param {number} y Pixels from the top of the workspace's SVG.
   */
  showAt(contents, x, y) {
    this.anchor = {x, y};
    this.scrollOffset = 0;
    // Later siblings paint on top.
    this.svgGroup_.parentNode.append(this.svgGroup_);
    this.show(contents);
  }

  /** Swaps the extra CSS class on the popup's root element. */
  setCSSClass(name) {
    const classes = this.svgGroup_.classList;
    if (this.customClass) {
      classes.remove(this.customClass);
    }
    if (name) {
      classes.add(name);
    }
    this.customClass = name;
  }

  setColour(colour) {
    setAttributes(this.panel, {fill: colour, stroke: colour});
    this.thumb.setAttribute('fill', colour);
  }

  hide() {
    const wasVisible = this.isVisible();
    super.hide();
    if (wasVisible) {
      this.onHide();
    }
  }

  /** Any click elsewhere closes the popup, whatever kind of flyout it spares. */
  autoHide() {
    this.hide();
  }

  getX() {
    return this.anchor.x;
  }

  getY() {
    return this.anchor.y;
  }

  /** Draws the panel at its current size and place. */
  position() {
    if (!this.isVisible()) {
      return;
    }
    const size = {width: this.getWidth(), height: this.getHeight()};
    const rx = PADDING * this.getFlyoutScale();
    setAttributes(this.panel, {...size, rx});
    setAttributes(this.clipShape, {...size, rx});
    this.positionAt_(size.width, size.height, this.getX(), this.getY());
    this.scrollTo(this.scrollOffset);
  }

  /**
   * Sizes the panel to its contents. Blockly calls this once it has stacked
   * them, and again when one of them changes.
   */
  reflowInternal_() {
    const elements = this.getContents()
      .filter((item) => item.getType() !== 'sep')
      .map((item) => item.getElement());
    const boxes = elements.map((element) => element.getBoundingRectangle());
    const edge = (side, pick) =>
      boxes.length ? pick(...boxes.map((box) => box[side])) : 0;
    const left = edge('left', Math.min);
    const right = edge('right', Math.max);
    const top = edge('top', Math.min);
    const bottom = edge('bottom', Math.max);

    if (this.RTL) {
      elements.forEach((element, i) => element.moveBy(right - boxes[i].right, 0));
    }

    // Output tabs stick out of the side where blocks start.
    const before = PADDING + (this.RTL ? 0 : this.tabWidth_);
    const after = PADDING + (this.RTL ? this.tabWidth_ : 0);
    const scale = this.getFlyoutScale();
    this.contentHeight = (bottom - top + 2 * PADDING) * scale;
    this.height_ = this.maxHeight > 0 ?
      Math.min(this.maxHeight, this.contentHeight) : this.contentHeight;
    // The scrollbar gets a lane of its own, on the side where blocks end.
    const lane = this.getScrollRange() ? 2 * THUMB_SIZE : 0;
    this.width_ = (before + right - left + after) * scale + lane;

    // Where the workspace origin goes to put the contents inside the padding.
    this.origin = {
      x: (before - left) * scale + (this.RTL ? lane : 0),
      y: (PADDING - top) * scale,
    };
    this.getWorkspace().scale = scale;
    this.position();
  }

  /** How far the contents can scroll, in pixels. */
  getScrollRange() {
    return Math.max(0, this.contentHeight - this.getHeight());
  }

  /** Scrolls to `offset` pixels from the top, or as near as possible. */
  scrollTo(offset) {
    const range = this.getScrollRange();
    this.scrollOffset = Blockly.utils.math.clamp(0, offset, range);

    const blocks = this.getWorkspace();
    blocks.scrollX = this.origin.x;
    blocks.scrollY = this.origin.y - this.scrollOffset;
    blocks.translate(blocks.scrollX, blocks.scrollY);

    this.thumb.style.display = range ? '' : 'none';
    if (range) {
      const {travel, length, inset} = this.getThumbTrack();
      setAttributes(this.thumb, {
        x: this.RTL ? THUMB_SIZE / 2 : this.getWidth() - 1.5 * THUMB_SIZE,
        y: inset + travel * (this.scrollOffset / range),
        height: length,
      });
    }
  }

  /** The thumb's length, and how far it can travel between the corners. */
  getThumbTrack() {
    const inset = PADDING * this.getFlyoutScale();
    const track = Math.max(0, this.getHeight() - 2 * inset);
    const share = this.getHeight() / this.contentHeight;
    const length = Math.min(track, Math.max(3 * THUMB_SIZE, track * share));
    return {inset, length, travel: track - length};
  }

  scrollToStart() {
    this.scrollTo(0);
  }

  /** Blockly's version positions the scrollbar that this popup removed. */
  setMetrics_() {}

  wheel_(e) {
    this.scrollTo(this.scrollOffset + Blockly.browserEvents.getScrollDeltaPixels(e).y);
    // Neither the page nor the workspace behind should react.
    e.preventDefault();
    e.stopPropagation();
  }

  dragThumb(e) {
    e.preventDefault();
    e.stopPropagation();
    const {travel} = this.getThumbTrack();
    if (!travel) {
      return;
    }
    const pixelsPerStep = this.getScrollRange() / travel;
    const grabbedAt = e.clientY - this.scrollOffset / pixelsPerStep;
    const drag = new AbortController();
    const during = (type, listener) =>
      this.thumb.addEventListener(type, listener, {signal: drag.signal});
    during('pointermove', (move) =>
      this.scrollTo((move.clientY - grabbedAt) * pixelsPerStep));
    // Fires after pointerup and pointercancel alike.
    during('lostpointercapture', () => drag.abort());
    this.thumb.setPointerCapture(e.pointerId);
  }

  /** Scrolls just far enough to show `bounds`, given in workspace units. */
  reveal(bounds, padding) {
    if (Blockly.Gesture.inProgress()) {
      return;
    }
    const scale = this.getFlyoutScale();
    const top = this.origin.y + bounds.top * scale - padding;
    const bottom = this.origin.y + bounds.bottom * scale + padding;
    if (top < this.scrollOffset) {
      this.scrollTo(top);
    } else if (bottom > this.scrollOffset + this.getHeight()) {
      // Something taller than the panel shows its top.
      this.scrollTo(Math.min(top, bottom - this.getHeight()));
    }
  }
}
