/** Turns a field's XML template into the elements a flyout can show. */

import * as Blockly from 'blockly/core';

const PLACEHOLDER = /{{text}}/g;

const FALLBACK_TEMPLATE = `
<xml>
  <block type="variables_get"><field name="VAR">{{text}}</field></block>
  <block type="variables_set"><field name="VAR">{{text}}</field></block>
</xml>`;

const ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

/**
 * @param {string} template XML whose `{{text}}` markers stand for `text`. An
 *     empty template means a getter and a setter for the variable `text`.
 * @param {string} text Inserted literally, whatever characters it contains.
 * @returns {!Array<!Element>} The top-level elements of the filled-in XML.
 */
export function fillTemplate(template, text) {
  const literal = text.replace(/[&<>"']/g, (char) => ENTITIES[char]);
  // Replacing through a function keeps `$&` and the like in the text literal.
  const xml = (template || FALLBACK_TEMPLATE).replace(PLACEHOLDER, () => literal);
  return Array.from(Blockly.utils.xml.textToDom(xml).children);
}
