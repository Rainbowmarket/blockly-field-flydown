'use strict';

import * as Blockly from 'blockly/core';
import {FieldTextInputWithFlydown} from './field_input_flydown_block.js';

export class Flydown extends Blockly.VerticalFlyout {
  constructor(workspaceOptions) {
    super(workspaceOptions);
    this.dragAngleRange_ = 360;
  }
};

Flydown.prototype.previousCSSClassName_ = '';

Flydown.prototype.VERTICAL_SEPARATION_FACTOR = 1;

/** Tallest the flydown may be, in screen pixels. Null means no limit. */
Flydown.prototype.maxHeight_ = null;
/** How far the contents are scrolled, in screen pixels. */
Flydown.prototype.scrollY_ = 0;
/** Height of all the contents, in screen pixels. */
Flydown.prototype.contentHeight_ = 0;
Flydown.prototype.SCROLLBAR_WIDTH = 6;

let clipPathCount = 0;

Flydown.prototype.createDom = function(cssClassName) {

  this.previousCSSClassName_ = cssClassName; 
  this.svgGroup_ =
      Blockly.utils.dom.createSvgElement('g', {'class': cssClassName}, null);
  this.svgBackground_ =
      Blockly.utils.dom.createSvgElement('path', {}, this.svgGroup_);

  // Keeps the blocks inside the background when the contents scroll.
  const clipId = 'blocklyFieldFlydownClip' + (++clipPathCount);
  const defs = Blockly.utils.dom.createSvgElement('defs', {}, this.svgGroup_);
  const clipPath = Blockly.utils.dom.createSvgElement(
      'clipPath', {'id': clipId}, defs);
  this.clipPath_ = Blockly.utils.dom.createSvgElement('path', {}, clipPath);
  const content = Blockly.utils.dom.createSvgElement(
      'g', {'clip-path': 'url(#' + clipId + ')'}, this.svgGroup_);
  content.appendChild(this.workspace_.createDom());

  this.scrollbarThumb_ = Blockly.utils.dom.createSvgElement('rect', {
    'class': 'blocklyFieldFlydownScrollbar',
    'display': 'none',
  }, this.svgGroup_);
  return this.svgGroup_;
};

Flydown.prototype.setCSSClass = function(newCSSClassName) {
  if (newCSSClassName !== this.previousCSSClassName_) {
    Blockly.utils.dom.removeClass(this.svgGroup_, this.previousCSSClassName_);
    Blockly.utils.dom.addClass(this.svgGroup_, newCSSClassName);
    this.previousCSSClassName_ = newCSSClassName;
  }
};

Flydown.prototype.init = function(workspace) {
  // v13 Flyout.init(targetWorkspace) takes one argument. The second `false`
  // previously passed here was already ignored on Blockly 12.
  Blockly.Flyout.prototype.init.call(this, workspace);
  this.workspace_.setTheme(workspace.getTheme());
  // Core scrolls through metrics this popup does not keep. Scroll our own way.
  this.workspace_.scrollBoundsIntoView = (bounds, padding = 10) => {
    this.scrollBoundsIntoView_(bounds, padding);
  };
  // Core's scrollbar would undo our translation; this popup draws its own.
  if (this.workspace_.scrollbar) {
    this.workspace_.scrollbar.setContainerVisible(false);
  }
  Blockly.browserEvents.bind(
      this.scrollbarThumb_, 'pointerdown', this, this.onThumbPointerDown_);

  Blockly.browserEvents.bind(this.svgGroup_, 'keydown', this, (e) => {
    if (e.key !== 'Escape' || !this.isVisible()) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const field = this.field_;
    this.hide();
    const block = field && field.getSourceBlock();
    if (block && !block.isDisposed()) {
      Blockly.getFocusManager().focusNode(field);
    }
  });

  const componentManager = workspace.getComponentManager();
  if (!componentManager.hasCapability(this.id, Blockly.ComponentManager.Capability.AUTOHIDEABLE)) {
      componentManager.addCapability(this.id, Blockly.ComponentManager.Capability.AUTOHIDEABLE);
  }

  // v12 Flyout.createBlock hid autoclosing flyouts when a block was copied
  // out. v13 moved copy into BlockDragStrategy and no longer calls hide().
  // Restore that dismiss so a drag from the flydown still closes it.
  if (!this.blockCreateHideWrapper_) {
    this.blockCreateHideWrapper_ = (event) => {
      if (!this.autoClose || !this.isVisible()) {
        return;
      }
      if (event.type === Blockly.Events.BLOCK_CREATE) {
        this.hide();
      }
    };
    workspace.addChangeListener(this.blockCreateHideWrapper_);
  }
};


Flydown.prototype.position = function() {
  return;
};

Flydown.prototype.showAt = function(xmlList, x, y) {
  this.scrollY_ = 0;
  Blockly.Events.disable();
  try {
    this.show(xmlList);
  } finally {
    Blockly.Events.enable();
  }

  const margin = this.CORNER_RADIUS * this.workspace_.scale;
  const edgeWidth = this.width_ - 2 * margin;
  const edgeHeight = this.height_ - 2 * margin;
  const path = ['M 0,' + margin];
  path.push('a', margin, margin, 0, 0, 1, margin, -margin); 
  path.push('h', edgeWidth); 
  path.push('a', margin, margin, 0, 0, 1, margin, margin); 
  path.push('v', edgeHeight); 
  path.push('a', margin, margin, 0, 0, 1, -margin, margin); 
  path.push('h', -edgeWidth); 
  path.push('a', margin, margin, 0, 0, 1, -margin, -margin); 
  path.push('z'); 
  this.svgBackground_.setAttribute('d', path.join(' '));
  this.clipPath_.setAttribute('d', path.join(' '));
  this.updateScroll_();
  this.svgGroup_.setAttribute('transform', 'translate(' + x + ', ' + y + ')');
};

// Overrides the sizing step only. Core's reflow() must stay in charge, because
// since Blockly 13.5 it is also what positions the blocks.
Flydown.prototype.reflowInternal_ = function() {
  this.workspace_.scale = this.targetWorkspace.scale;
  const scale = this.workspace_.scale;
  const margin = this.CORNER_RADIUS * scale;
  const blocks = this.workspace_.getTopBlocks(false);

  // Use top blocks only. getContents() includes gap separators whose y=0
  // would collapse the top inset and throw off even padding.
  let minTop = Infinity;
  let maxVisualBottom = 0;
  let maxRight = 0;
  for (let i = 0, block; block = blocks[i]; i++) {
    const xy = block.getRelativeToSurfaceXY();
    const hw = block.getHeightWidth();
    minTop = Math.min(minTop, xy.y);
    maxVisualBottom = Math.max(maxVisualBottom, xy.y + hw.height);
    if (block.getBoundingRectangle) {
      maxRight = Math.max(maxRight, block.getBoundingRectangle().right);
    } else {
      maxRight = Math.max(maxRight, xy.x + hw.width);
    }
  }
  if (minTop === Infinity) {
    minTop = this.CORNER_RADIUS;
  }

  const inset = this.CORNER_RADIUS + this.tabWidth_;
  if (this.RTL) {
    // Right-align, mirroring the left-to-right padding.
    const boxes = blocks.map((block) => block.getBoundingRectangle());
    maxRight = inset + Math.max(0, ...boxes.map((box) => box.getWidth()));
    blocks.forEach((block, i) => {
      const right = maxRight + this.CORNER_RADIUS - inset;
      block.moveBy(right - boxes[i].right, 0);
    });
  }

  const flydownWidth = maxRight * scale + margin;
  const flydownHeight = maxVisualBottom * scale + minTop * scale;

  this.contentHeight_ = flydownHeight;
  this.height_ = this.maxHeight_ > 0 ?
      Math.min(flydownHeight, this.maxHeight_) : flydownHeight;
  // Room for the scrollbar, beside the blocks rather than over them.
  this.scrollbarGutter_ = this.getMaxScroll_() ? 2 * this.SCROLLBAR_WIDTH : 0;
  this.width_ = flydownWidth + this.scrollbarGutter_;
  // Core reflows again when a block in the flydown changes.
  this.updateScroll_();
};

/** The furthest the contents can scroll, in screen pixels. */
Flydown.prototype.getMaxScroll_ = function() {
  return Math.max(0, this.contentHeight_ - this.height_);
};

/** Scrolls the contents to `y` screen pixels from the top. */
Flydown.prototype.scrollTo_ = function(y) {
  this.scrollY_ = y;
  this.updateScroll_();
};

/** Clamps the scroll, then moves the blocks and the scrollbar thumb. */
Flydown.prototype.updateScroll_ = function() {
  const maxScroll = this.getMaxScroll_();
  this.scrollY_ = Math.min(Math.max(0, this.scrollY_), maxScroll);
  const ws = this.workspace_;
  ws.scrollX = this.RTL ? this.scrollbarGutter_ || 0 : 0;
  ws.scrollY = -this.scrollY_;
  ws.translate(ws.scrollX, ws.scrollY);

  const thumb = this.scrollbarThumb_;
  if (!thumb) {
    return;
  }
  if (!maxScroll) {
    thumb.setAttribute('display', 'none');
    return;
  }
  const margin = this.CORNER_RADIUS * ws.scale;
  const width = this.SCROLLBAR_WIDTH;
  const track = this.height_ - 2 * margin;
  const length = Math.max(width * 3, track * this.height_ / this.contentHeight_);
  const top = margin + (track - length) * this.scrollY_ / maxScroll;
  const x = this.RTL ? width / 2 : this.width_ - width * 1.5;
  thumb.setAttribute('display', 'block');
  thumb.setAttribute('x', x);
  thumb.setAttribute('y', top);
  thumb.setAttribute('width', width);
  thumb.setAttribute('height', length);
  thumb.setAttribute('rx', width / 2);
  this.thumbTrack_ = track - length;
};

// Core's version drives a scrollbar this popup does not use.
Flydown.prototype.setMetrics_ = function() {};

Flydown.prototype.wheel_ = function(e) {
  const delta = Blockly.browserEvents.getScrollDeltaPixels(e);
  if (delta.y && this.getMaxScroll_()) {
    this.scrollTo_(this.scrollY_ + delta.y);
  }
  // Don't scroll the page or zoom the workspace.
  e.preventDefault();
  e.stopPropagation();
};

/** Drags the scrollbar thumb, which also lets touch users scroll. */
Flydown.prototype.onThumbPointerDown_ = function(e) {
  e.preventDefault();
  e.stopPropagation();
  const thumb = this.scrollbarThumb_;
  const startY = e.clientY;
  const startScroll = this.scrollY_;
  thumb.setPointerCapture(e.pointerId);
  const onMove = (move) => {
    if (this.thumbTrack_ > 0) {
      const moved = move.clientY - startY;
      this.scrollTo_(startScroll + moved * this.getMaxScroll_() / this.thumbTrack_);
    }
  };
  const onEnd = () => {
    thumb.removeEventListener('pointermove', onMove);
    thumb.removeEventListener('pointerup', onEnd);
    thumb.removeEventListener('pointercancel', onEnd);
  };
  thumb.addEventListener('pointermove', onMove);
  thumb.addEventListener('pointerup', onEnd);
  thumb.addEventListener('pointercancel', onEnd);
};

/** Scrolls so `bounds`, in workspace units, is visible. */
Flydown.prototype.scrollBoundsIntoView_ = function(bounds, padding) {
  if (!this.getMaxScroll_() || Blockly.Gesture.inProgress()) {
    return;
  }
  const scale = this.workspace_.scale;
  const top = bounds.top * scale - padding;
  const bottom = bounds.bottom * scale + padding;
  if (top < this.scrollY_) {
    this.scrollTo_(top);
  } else if (bottom > this.scrollY_ + this.height_) {
    this.scrollTo_(Math.min(top, bottom - this.height_));
  }
};

Flydown.prototype.onMouseMove_ = function(e) {

  return;
};

Flydown.prototype.placeNewBlock_ = function(originBlock) {
  const targetWorkspace = this.targetWorkspace;
  const svgRootOld = originBlock.getSvgRoot();
  if (!svgRootOld) {
    throw Error('originBlock is not rendered.');
  }

  let scale = this.workspace_.scale;

  const xyOld = this.workspace_.getSvgXY(svgRootOld);

  const scrollX = xyOld.x;
  xyOld.x += scrollX / targetWorkspace.scale - scrollX;

  const scrollY = xyOld.y;
  scale = targetWorkspace.scale;
  xyOld.y += scrollY / scale - scrollY;

  const xml = Blockly.Xml.blockToDom(originBlock);
  const block = Blockly.Xml.domToBlock(xml, targetWorkspace);
  const svgRootNew = block.getSvgRoot();
  if (!svgRootNew) {
    throw Error('block is not rendered.');
  }

  const xyNew = targetWorkspace.getSvgXY(svgRootNew);

  xyNew.x +=
      targetWorkspace.scrollX / targetWorkspace.scale - targetWorkspace.scrollX;
  xyNew.y +=
      targetWorkspace.scrollY / targetWorkspace.scale - targetWorkspace.scrollY;

  const toolbox = typeof targetWorkspace.getToolbox === 'function' ?
      targetWorkspace.getToolbox() : targetWorkspace.toolbox_;
  if (toolbox && !targetWorkspace.scrollbar) {
    xyNew.x += toolbox.getWidth() / targetWorkspace.scale;
    xyNew.y += toolbox.getHeight() / targetWorkspace.scale;
  }

  block.moveBy(xyOld.x - xyNew.x, xyOld.y - xyNew.y);
  return block;
};

Flydown.prototype.shouldHide = true;

Flydown.prototype.hide = function() {
  if (this.shouldHide) {
    Blockly.Flyout.prototype.hide.call(this);
    // Another workspace's flydown may be the open one.
    if (FieldTextInputWithFlydown.openFieldFlydown_ === this.field_) {
      FieldTextInputWithFlydown.openFieldFlydown_ = null;
    }
  }
  this.shouldHide = true;
};

Flydown.prototype.autoHide = function(_onlyClosePopups) {
  // Always hide this flydown. Core's Flyout.autoHide only closes the workspace
  // toolbox flyout (`getFlyout(true) === this`). This instance is a field
  // popup, so hideChaff must still dismiss it — including when
  // onlyClosePopups is true, which matches 2.0.0 behavior.
  this.hide();
};

