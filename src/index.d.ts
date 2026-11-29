import * as Blockly from 'blockly/core';

export interface FieldTextInputWithFlydownFromJsonConfig
  extends Blockly.FieldTextInputFromJsonConfig {
  /** XML for the flydown's blocks. `{{text}}` becomes the field's text. */
  xmlData?: string;
  displayLocation?: string;
}

declare class Flydown extends Blockly.VerticalFlyout {
  setCSSClass(newCSSClassName: string): void;
  showAt(
    xmlList: Blockly.utils.toolbox.FlyoutDefinition,
    x: number,
    y: number,
  ): void;
}

export class FieldTextInputWithFlydown extends Blockly.FieldTextInput {
  /** Hover and long-press delay, in milliseconds. */
  static timeout: number;
  static readonly DISPLAY_BELOW: string;
  static readonly DISPLAY_RIGHT: string;
  static DISPLAY_LOCATION: string;

  displayLocation: string;
  xmlData: string;

  constructor(name?: string, xmlData?: string, opt_displayLocation?: string);

  /** Hides the open flydown, if there is one. */
  static hide(): void;

  static override fromJson(
    options: FieldTextInputWithFlydownFromJsonConfig,
  ): FieldTextInputWithFlydown;
}

export class FieldFlydown {
  /** Call once for each injected workspace. */
  static init(workspace: Blockly.WorkspaceSvg): void;
  static Flydown: typeof Flydown;
}

// Keeps Flydown, which the package does not export by name, private.
export {};
