import * as Blockly from 'blockly/core';

export interface FieldTextInputWithFlydownFromJsonConfig
  extends Blockly.FieldTextInputFromJsonConfig {
  /** XML for the flydown's blocks. `{{text}}` becomes the field's text. */
  xmlData?: string;
  /** Has no effect: the flydown always opens below the field. */
  displayLocation?: string;
  /** Tallest the flydown may be, in screen pixels, before its blocks scroll. */
  maxHeight?: number | null;
}

declare class Flydown extends Blockly.VerticalFlyout {
  constructor(workspace: Blockly.WorkspaceSvg, onHide?: () => void);
  /** Swaps the extra CSS class on the flydown's root element. */
  setCSSClass(name: string): void;
  showAt(
    contents: Blockly.utils.toolbox.FlyoutDefinition,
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
  /**
   * Default tallest a flydown may be, in screen pixels, before its blocks
   * scroll. Null, the default, means no limit.
   */
  static MAX_HEIGHT: number | null;

  /** Has no effect: the flydown always opens below the field. */
  displayLocation: string;
  xmlData: string;
  /** Overrides MAX_HEIGHT for this field. Null uses MAX_HEIGHT. */
  maxHeight: number | null;

  /** Sets maxHeight. Returns this field. */
  setMaxHeight(maxHeight: number | null): this;

  constructor(text?: string, xmlData?: string, displayLocation?: string);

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
