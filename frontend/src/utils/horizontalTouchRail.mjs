// Vertical scrolling stays with the browser. Only a clearly horizontal,
// single-finger gesture moves the rail. No global touch or wheel listeners.
export function createHorizontalTouchRail() {
  let drag = null;
  let suppressClickUntil = 0;

  const end = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    if (drag.axis === "x") suppressClickUntil = Date.now() + 450;
    drag = null;
  };

  return {
    onPointerDown(event) {
      if (event.pointerType !== "touch") return;
      if (!event.isPrimary) {
        drag = null; // let the browser handle pinch zoom
        return;
      }
      suppressClickUntil = 0;
      const rail = event.currentTarget;
      if (!rail.ownerDocument.defaultView.matchMedia("(max-width: 860px)").matches ||
          rail.scrollWidth <= rail.clientWidth + 1) return;
      drag = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        left: rail.scrollLeft, axis: null,
      };
    },
    onPointerMove(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (drag.axis === null) {
        // Ambiguous and vertical swipes never capture pointer or move the rail.
        if (Math.abs(dy) >= 9 && Math.abs(dy) >= Math.abs(dx)) {
          drag = null;
          return;
        }
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
        drag.axis = "x";
        // Touch pointers already get implicit capture on their original target;
        // taking capture from a button here can cancel the drag on some browsers.
      }
      event.currentTarget.scrollLeft = drag.left - dx;
    },
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
    onClickCapture(event) {
      // Do not open a course if the swipe began on its CTA. A new deliberate
      // touch or a keyboard-generated click still activates the button.
      if (event.detail !== 0 && (drag?.axis === "x" || Date.now() < suppressClickUntil)) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}
