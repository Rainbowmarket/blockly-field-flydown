/** Connects each workspace to its popup and tracks which one is open. */

import * as Blockly from 'blockly/core';
import {fillTemplate} from './block_template.js';
import {FlydownPopup} from './flydown_popup.js';
import {cancelPendingGesture} from './open_gestures.js';

/** Space between a field and the popup below it, in pixels. */
const FIELD_GAP = 5;

/** @type {!WeakMap<!Blockly.WorkspaceSvg, !FlydownManager>} */
const managers = new WeakMap();

/** The manager whose popup is open. Only one is, over all workspaces. */
let openManager = null;

export class FlydownManager {
  /** Gives a workspace a popup, unless it has one. */
  static install(workspace) {
    if (!managers.has(workspace)) {
      managers.set(workspace, new FlydownManager(workspace));
    }
  }

  /**
   * Finds the manager for a workspace. One without its own, such as a mutator
   * bubble's, uses its nearest ancestor's.
   *
   * @returns {?FlydownManager}
   */
  static find(workspace) {
    for (let ws = workspace; ws; ws = ws.options.parentWorkspace) {
      if (managers.has(ws)) {
        return managers.get(ws);
      }
    }
    return null;
  }

  static closeAny() {
    cancelPendingGesture();
    if (openManager) {
      openManager.popup.hide();
    }
  }

  constructor(workspace) {
    this.workspace = workspace;
    this.field = null;
    this.popup = new FlydownPopup(workspace, () => {
      this.field = null;
      if (openManager === this) {
        openManager = null;
      }
    });
    // Capture, to act before Blockly's listener moves focus to the workspace.
    this.popup.svgGroup_.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.field) {
        e.preventDefault();
        e.stopPropagation();
        this.returnFocus();
      }
    }, {capture: true});
  }

  isOpenFor(field) {
    return this.field === field;
  }

  /** Shows a field's blocks just below it. */
  open(field) {
    FlydownManager.closeAny();
    this.workspace.hideChaff();

    const {popup} = this;
    popup.maxHeight = field.getMaxHeight();
    popup.setColour(field.getSourceBlock().getColour());
    const {x, y} = this.locate(field);
    try {
      popup.showAt(fillTemplate(field.xmlData, field.getText() || 'default'), x, y);
      this.field = field;
      openManager = this;
    } catch (e) {
      // Usually a mistake in the field's XML. Blockly pauses undo while it
      // fills a flyout, so a failure there must resume it.
      Blockly.Events.setRecordUndo(true);
      popup.hide();
      console.error('Could not open the flydown.', e);
    }
  }

  /** The point below a field, in pixels from the workspace SVG's corner. */
  locate(field) {
    const svgBox = this.workspace.getParentSvg().getBoundingClientRect();
    const fieldBox = field.getSvgRoot().getBoundingClientRect();
    return {
      x: fieldBox.left - svgBox.left,
      y: fieldBox.bottom - svgBox.top + FIELD_GAP,
    };
  }

  focusFirstBlock() {
    const [first] = this.popup.getWorkspace().getTopBlocks(true);
    if (first) {
      Blockly.getFocusManager().focusNode(first);
    }
  }

  /** Closes the popup and puts keyboard focus back on its field. */
  returnFocus() {
    const {field} = this;
    this.popup.hide();
    Blockly.getFocusManager().focusNode(field);
  }
}
