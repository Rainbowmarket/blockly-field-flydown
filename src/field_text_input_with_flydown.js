/** A text input field that offers related blocks in a popup below it. */

import * as Blockly from 'blockly/core';
import {FlydownManager} from './flydown_manager.js';
import {watchOpenGestures} from './open_gestures.js';

export class FieldTextInputWithFlydown extends Blockly.FieldTextInput {
  /** How long to hover or press before the flydown opens, in milliseconds. */
  static timeout = 500;

  /** Default for fields without their own maxHeight. Null means no limit. */
  static MAX_HEIGHT = null;

  // Accepted for compatibility. The flydown always opens below the field.
  static DISPLAY_BELOW = 'BELOW';
  static DISPLAY_RIGHT = 'RIGHT';
  static DISPLAY_LOCATION = 'BELOW';

  /**
   * @param {string=} text Initial text.
   * @param {string=} xmlData XML of the flydown's blocks, where `{{text}}`
   *     stands for the field's text.
   * @param {string=} displayLocation Has no effect.
   */
  constructor(text, xmlData = '', displayLocation = 'RIGHT') {
    super(text);
    this.xmlData = xmlData;
    this.displayLocation = displayLocation;
    this.maxHeight = null;
    this.stopWatching = null;
  }

  static fromJson(options) {
    const text = Blockly.utils.parsing.replaceMessageReferences(options.text);
    const field = new this(text, options.xmlData, options.displayLocation);
    field.setMaxHeight(options.maxHeight ?? null);
    field.configure_(options);
    return field;
  }

  /** Closes the open flydown, if any, and forgets one about to open. */
  static hide() {
    FlydownManager.closeAny();
  }

  /** Limits this field's flydown, in pixels. Returns the field. */
  setMaxHeight(maxHeight) {
    this.maxHeight = maxHeight;
    return this;
  }

  /** The limit in effect: the field's own, or else the default. */
  getMaxHeight() {
    return this.maxHeight ?? FieldTextInputWithFlydown.MAX_HEIGHT;
  }

  bindEvents_() {
    super.bindEvents_();
    const root = this.getSvgRoot();
    root.classList.add('naviyraFlydownField');
    if (this.getSourceBlock().isInFlyout) {
      return;
    }
    this.stopWatching = watchOpenGestures(root, {
      getDelay: () => FieldTextInputWithFlydown.timeout,
      onHover: () => {
        const manager = this.findManager();
        if (manager && !manager.isOpenFor(this) && this.isIdle()) {
          manager.open(this);
        }
      },
      onLongPress: () => {
        const manager = this.findManager();
        if (manager && this.isIdle()) {
          // Otherwise lifting the finger would open the text editor, and
          // holding on would open the context menu.
          this.getSourceBlock().workspace.cancelCurrentGesture();
          manager.open(this);
        }
      },
      onShortcut: () => {
        const manager = this.findManager();
        if (!manager) {
          return false;
        }
        manager.open(this);
        if (manager.isOpenFor(this)) {
          manager.focusFirstBlock();
        }
        return true;
      },
    });
  }

  findManager() {
    const manager = FlydownManager.find(this.getSourceBlock().workspace);
    if (!manager) {
      console.warn('This workspace needs FieldFlydown.init(workspace) for flydowns.');
    }
    return manager;
  }

  /** Whether the user is neither dragging nor typing in this field. */
  isIdle() {
    return !this.isBeingEdited_ && !this.getSourceBlock().workspace.isDragging();
  }

  dispose() {
    if (this.stopWatching) {
      this.stopWatching();
      this.stopWatching = null;
    }
    const block = this.getSourceBlock();
    const manager = block && FlydownManager.find(block.workspace);
    if (manager && manager.isOpenFor(this)) {
      FlydownManager.closeAny();
    }
    super.dispose();
  }
}
