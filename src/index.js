import * as Blockly from 'blockly/core';
import {FieldTextInputWithFlydown} from './field_text_input_with_flydown.js';
import {FlydownManager} from './flydown_manager.js';
import {FlydownPopup} from './flydown_popup.js';

const FIELD_TYPE = 'field_text_input_with_flydown';

/** Sets up workspaces for FieldTextInputWithFlydown. */
class FieldFlydown {
  static Flydown = FlydownPopup;

  /** Call once for each injected workspace. Further calls do nothing. */
  static init(workspace) {
    FlydownManager.install(workspace);
  }
}

if (Blockly.registry.hasItem(Blockly.registry.Type.FIELD, FIELD_TYPE)) {
  console.warn(`Field "${FIELD_TYPE}" is already registered.`);
} else {
  Blockly.fieldRegistry.register(FIELD_TYPE, FieldTextInputWithFlydown);
}

export {FieldTextInputWithFlydown, FieldFlydown};
