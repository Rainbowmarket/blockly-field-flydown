/** Recognizes the hover, long-press and keyboard gestures that open a popup. */

/** Finger travel, in pixels, that turns a long-press into a drag. */
const LONG_PRESS_SLOP = 10;

/** The one countdown in progress. A page has one pointer to rest on a field. */
let countdown = null;

/** Abandons whatever gesture is being timed, on any element. */
export function cancelPendingGesture() {
  if (countdown) {
    countdown.abort();
    countdown = null;
  }
}

/**
 * Runs `callback` after `delay` ms, unless another gesture starts first.
 *
 * @returns {!AbortSignal} Aborted once the countdown finishes or is cancelled.
 */
function startCountdown(delay, callback) {
  cancelPendingGesture();
  const current = new AbortController();
  countdown = current;
  const timer = setTimeout(() => {
    cancelPendingGesture();
    callback();
  }, delay);
  current.signal.addEventListener('abort', () => clearTimeout(timer));
  return current.signal;
}

/**
 * Watches `element` until the returned function is called.
 *
 * @param {!Element} element
 * @param {{
 *   getDelay: function(): number,
 *   onHover: function(): void,
 *   onLongPress: function(): void,
 *   onShortcut: function(): boolean,
 * }} actions `onShortcut` returns whether it handled the key press.
 * @returns {function(): void} Stops watching.
 */
export function watchOpenGestures(element, actions) {
  const watching = new AbortController();
  let ownCountdown = null;

  const begin = (callback) => {
    ownCountdown = startCountdown(actions.getDelay(), callback);
    return ownCountdown;
  };
  const cancelOwn = () => {
    if (ownCountdown && !ownCountdown.aborted) {
      cancelPendingGesture();
    }
  };
  const on = (type, listener) =>
    element.addEventListener(type, listener, {signal: watching.signal});

  on('pointerenter', (e) => {
    // A finger "enters" as it lands, and a held button means a drag.
    if (e.pointerType !== 'touch' && !e.buttons) {
      begin(actions.onHover);
    }
  });

  on('pointerleave', cancelOwn);

  on('pointerdown', (e) => {
    cancelPendingGesture();
    if (e.pointerType === 'mouse' || !e.isPrimary) {
      return;
    }
    const signal = begin(actions.onLongPress);
    // Capture on the document, because Blockly stops these from bubbling.
    const during = (type, listener) =>
      document.addEventListener(type, listener, {capture: true, signal});
    during('pointerup', cancelOwn);
    during('pointercancel', cancelOwn);
    during('pointermove', (move) => {
      const travel = Math.hypot(move.clientX - e.clientX, move.clientY - e.clientY);
      if (travel > LONG_PRESS_SLOP) {
        cancelOwn();
      }
    });
    during('pointerdown', (other) => {
      // A second finger makes this a pinch.
      if (other.pointerId !== e.pointerId) {
        cancelOwn();
      }
    });
  });

  on('keydown', (e) => {
    const modified = e.ctrlKey || e.metaKey || e.shiftKey;
    if (e.key === 'ArrowDown' && e.altKey && !modified && actions.onShortcut()) {
      e.preventDefault();
      e.stopPropagation();
    }
  });

  return () => {
    cancelOwn();
    watching.abort();
  };
}
