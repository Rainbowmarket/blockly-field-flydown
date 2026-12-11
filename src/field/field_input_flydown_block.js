'use strict';

import * as Blockly from 'blockly/core';

// Finger movement, in pixels, that turns a long-press into a drag.
const LONG_PRESS_SLOP = 10;
// Browsers emulate mouse events after a touch; ignore hovers this soon after.
const EMULATED_MOUSE_MS = 1000;

const XML_ESCAPES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
};

function escapeXml(text) {
    return text.replace(/[&<>"']/g, (c) => XML_ESCAPES[c]);
}

export class FieldTextInputWithFlydown extends Blockly.FieldTextInput {
    static timeout = 500;
    static showPid_ = 0;
    static pendingField_ = null;
    static lastTouchTime_ = -Infinity;
    static openFieldFlydown_ = null;
    static DISPLAY_BELOW = 'BELOW';
    static DISPLAY_RIGHT = 'RIGHT';
    static DISPLAY_LOCATION = FieldTextInputWithFlydown.DISPLAY_BELOW;
    /**
     * Default tallest a flydown may be, in screen pixels, before its blocks
     * scroll. Null means no limit.
     */
    static MAX_HEIGHT = null;

    constructor(name, xmlData, opt_displayLocation) {
        super(name);
        this.EDITABLE = true;
        this.displayLocation = opt_displayLocation || FieldTextInputWithFlydown.DISPLAY_RIGHT;
        this.xmlData = xmlData || '';
        /**
         * Tallest this field's flydown may be, in screen pixels, before its
         * blocks scroll. Null uses FieldTextInputWithFlydown.MAX_HEIGHT.
         */
        this.maxHeight = null;
    }

    /** Sets the flydown's maximum height. Returns this field, for chaining. */
    setMaxHeight(maxHeight) {
        this.maxHeight = maxHeight;
        return this;
    }

    static fromJson(options) {
        const text = Blockly.utils.parsing.replaceMessageReferences(options.text);
        const field = new this(text, options.xmlData, options.displayLocation);
        if (options.maxHeight !== undefined) {
            field.setMaxHeight(options.maxHeight);
        }
        field.configure_(options);
        return field;
    }

    init() {
        super.init();
        Blockly.utils.dom.addClass(this.fieldGroup_, this.fieldCSSClassName);

        this.mouseOverWrapper_ = Blockly.browserEvents.bind(
            this.fieldGroup_, 'mouseover', this, this.onMouseOver_
        );
        this.mouseOutWrapper_ = Blockly.browserEvents.bind(
            this.fieldGroup_, 'mouseout', this, this.onMouseOut_
        );
        this.pointerDownWrapper_ = Blockly.browserEvents.bind(
            this.fieldGroup_, 'pointerdown', this, this.onPointerDown_
        );
        this.keyDownWrapper_ = Blockly.browserEvents.bind(
            this.fieldGroup_, 'keydown', this, this.onKeyDown_
        );
    }

    onMouseOver_(e) {
        const afterTouch = Date.now() - FieldTextInputWithFlydown.lastTouchTime_ <
            EMULATED_MOUSE_MS;
        if (!afterTouch && !this.sourceBlock_.isInFlyout &&
            FieldTextInputWithFlydown.showPid_ == 0) {
            this.scheduleShow_();
        }
        e.stopPropagation();
    }

    onMouseOut_(e) {
        FieldTextInputWithFlydown.cancelShow_();
        e.stopPropagation();
    }

    scheduleShow_() {
        FieldTextInputWithFlydown.cancelShow_();
        FieldTextInputWithFlydown.pendingField_ = this;
        FieldTextInputWithFlydown.showPid_ = window.setTimeout(
            this.showFlydownMaker_(),
            FieldTextInputWithFlydown.timeout
        );
    }

    static cancelShow_() {
        window.clearTimeout(FieldTextInputWithFlydown.showPid_);
        FieldTextInputWithFlydown.showPid_ = 0;
        FieldTextInputWithFlydown.pendingField_ = null;
    }

    /** Opens the flydown on a touch or pen long-press. */
    onPointerDown_(e) {
        this.cancelLongPress_();
        if (e.pointerType === 'mouse') {
            return;
        }
        FieldTextInputWithFlydown.lastTouchTime_ = Date.now();
        FieldTextInputWithFlydown.cancelShow_();
        if (!e.isPrimary || this.sourceBlock_.isInFlyout) {
            return;
        }

        const onMove = (move) => {
            if (Math.hypot(move.clientX - e.clientX, move.clientY - e.clientY) >
                LONG_PRESS_SLOP) {
                this.cancelLongPress_();
            }
        };
        const onEnd = () => {
            FieldTextInputWithFlydown.lastTouchTime_ = Date.now();
            this.cancelLongPress_();
        };
        // A second finger makes this a pinch, not a long-press.
        const onOtherDown = (down) => {
            if (down.pointerId !== e.pointerId) {
                this.cancelLongPress_();
            }
        };
        // Capture phase, because Blockly's gestures stop propagation.
        document.addEventListener('pointermove', onMove, true);
        document.addEventListener('pointerup', onEnd, true);
        document.addEventListener('pointercancel', onEnd, true);
        document.addEventListener('pointerdown', onOtherDown, true);

        const pid = window.setTimeout(() => {
            this.cancelLongPress_();
            const workspace = this.getSourceBlock().workspace;
            if (workspace.isDragging() || this.htmlInput_ || !this.getFlydown_()) {
                return;
            }
            // Stops the release from opening the text editor, and Blockly's own
            // long-press from opening the context menu.
            workspace.cancelCurrentGesture();
            FieldTextInputWithFlydown.lastTouchTime_ = Date.now();
            this.tryShowFlydown_();
        }, FieldTextInputWithFlydown.timeout);

        this.longPressCleanup_ = () => {
            window.clearTimeout(pid);
            document.removeEventListener('pointermove', onMove, true);
            document.removeEventListener('pointerup', onEnd, true);
            document.removeEventListener('pointercancel', onEnd, true);
            document.removeEventListener('pointerdown', onOtherDown, true);
        };
    }

    cancelLongPress_() {
        if (this.longPressCleanup_) {
            this.longPressCleanup_();
            this.longPressCleanup_ = null;
        }
    }

    /** Opens the flydown with Alt+Down and focuses its first block. */
    onKeyDown_(e) {
        if (e.key !== 'ArrowDown' || !e.altKey || e.ctrlKey || e.metaKey ||
            e.shiftKey || this.sourceBlock_.isInFlyout || !this.getFlydown_()) {
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        FieldTextInputWithFlydown.cancelShow_();
        this.tryShowFlydown_();

        const flydown = this.getFlydown_();
        const first = flydown.isVisible() &&
            flydown.getWorkspace().getTopBlocks(true)[0];
        if (first) {
            Blockly.getFocusManager().focusNode(first);
        }
    }

    tryShowFlydown_() {
        try {
            this.showFlydown_();
        } catch (e) {
            console.error('Failed to show flydown', e);
        }
    }

    /**
     * The workspace whose flydown this field uses: the block's own, or the
     * nearest ancestor with one (for example, from inside a mutator bubble).
     */
    getFlydownWorkspace_() {
        const block = this.getSourceBlock();
        let workspace = block && block.workspace;
        while (workspace && !workspace.flydown_) {
            workspace = workspace.options && workspace.options.parentWorkspace;
        }
        return workspace || null;
    }

    getFlydown_() {
        const workspace = this.getFlydownWorkspace_();
        return workspace ? workspace.flydown_ : null;
    }

    showFlydownMaker_() {
        const field = this;
        return function () {
            if (FieldTextInputWithFlydown.showPid_ !== 0 &&
                !field.getSourceBlock().workspace.isDragging() &&
                !field.htmlInput_) {
                field.tryShowFlydown_();
            }
            FieldTextInputWithFlydown.cancelShow_();
        };
    }

    showFlydown_() {
        const workspace = this.getFlydownWorkspace_();
        if (!workspace) {
            console.error('No flydown found. Call FieldFlydown.init(workspace) first.');
            return;
        }

        FieldTextInputWithFlydown.hide(); // It may be open on another workspace.
        workspace.hideChaff();

        const flydown = workspace.flydown_;
        if (!flydown.svgGroup_) {
            console.error("Flydown's SVG group is not properly initialized!");
            return;
        }

        workspace.getParentSvg().appendChild(flydown.svgGroup_);

        const scale = flydown.targetWorkspace.scale;
        flydown.workspace_.setScale(scale);
    
        flydown.setCSSClass(this.flyoutCSSClassName);

        const sourceBlock = this.getSourceBlock();
        document.documentElement.style.setProperty(
            '--flydown-bg-color',
            sourceBlock.getColour()
        );
            
        const blocksXMLText = this.flydownBlocksXML_();
        const blocksDom = Blockly.utils.xml.textToDom(blocksXMLText);
        const blocksXMLList = blocksDom.children;
    
        const xy = workspace.getSvgXY(this.borderRect_);
        const borderBBox = this.borderRect_.getBBox();
    
        xy.y += borderBBox.height * scale + 5;
    
        flydown.field_ = this;
        flydown.maxHeight_ = this.maxHeight != null ?
            this.maxHeight : FieldTextInputWithFlydown.MAX_HEIGHT;
        flydown.showAt(blocksXMLList, xy.x, xy.y);
        FieldTextInputWithFlydown.openFieldFlydown_ = this;
    }
    
    flydownBlocksXML_() {
        const name = this.getText() || 'default';
        
        if (typeof this.xmlData === 'string' && this.xmlData) {
            const escaped = escapeXml(name);
            // A function, so that `$&` and similar in the name stay literal.
            return this.xmlData.replace(/{{text}}/g, () => escaped);
        }

        return this.getDefaultXML_(name);
    }
    
    getDefaultXML_(name) {
        const escaped = escapeXml(name);
        return `
            <xml>
                <block type="variables_get">
                    <field name="VAR">${escaped}</field>
                </block>
                <block type="variables_set">
                    <field name="VAR">${escaped}</field>
                </block>
            </xml>
        `;
    }

    static hide() {
        FieldTextInputWithFlydown.cancelShow_();
        const field = FieldTextInputWithFlydown.openFieldFlydown_;
        const flydown = field && field.getFlydown_();
        if (flydown) {
            flydown.hide();
        }
        FieldTextInputWithFlydown.openFieldFlydown_ = null;
    }

    dispose() {
        this.cancelLongPress_();
        if (FieldTextInputWithFlydown.pendingField_ === this) {
            FieldTextInputWithFlydown.cancelShow_();
        }
        if (FieldTextInputWithFlydown.openFieldFlydown_ === this) {
            FieldTextInputWithFlydown.hide();
        }
        super.dispose();
        
        // Should also clean up event listeners:
        if (this.mouseOverWrapper_) {
            Blockly.browserEvents.unbind(this.mouseOverWrapper_);
            this.mouseOverWrapper_ = null;
        }
        if (this.mouseOutWrapper_) {
            Blockly.browserEvents.unbind(this.mouseOutWrapper_);
            this.mouseOutWrapper_ = null;
        }
        if (this.pointerDownWrapper_) {
            Blockly.browserEvents.unbind(this.pointerDownWrapper_);
            this.pointerDownWrapper_ = null;
        }
        if (this.keyDownWrapper_) {
            Blockly.browserEvents.unbind(this.keyDownWrapper_);
            this.keyDownWrapper_ = null;
        }
    }
}
