import test from "node:test";
import assert from "node:assert/strict";
import { createHorizontalTouchRail } from "../src/utils/horizontalTouchRail.mjs";
function fixture(mobile = true) {
  const rail = { scrollWidth: 1000, clientWidth: 320, scrollLeft: 0, ownerDocument: {
    defaultView: { matchMedia: () => ({ matches: mobile }) },
  } };
  const handlers = createHorizontalTouchRail();
  let prevented = 0;
  function event(x,y,extras={}) {
    return { pointerId:1, pointerType:"touch", isPrimary:true,
      clientX:x,clientY:y,currentTarget:rail,detail:1,
      preventDefault:()=>prevented++,stopPropagation:()=>{}, ...extras };
  }
  return {rail,handlers,event,prevented:()=>prevented};
}
test("vertical and diagonal swipes never scroll the horizontal rail", () => {
  const f=fixture(), {handlers:h,event:e}=f;
  h.onPointerDown(e(260,200)); h.onPointerMove(e(247,170)); h.onPointerMove(e(190,110)); h.onPointerUp(e(190,110));
  assert.equal(f.rail.scrollLeft,0);
  assert.equal(f.prevented(),0);
});
test("deliberate horizontal swipe scrolls and suppresses accidental navigation", () => {
  const f=fixture(), {handlers:h,event:e}=f;
  h.onPointerDown(e(260,200)); h.onPointerMove(e(240,202)); h.onPointerMove(e(100,206)); h.onPointerUp(e(100,206));
  assert.equal(f.rail.scrollLeft,160);
  h.onClickCapture(e(100,206)); assert.equal(f.prevented(),1);
});
test("a fresh tap and keyboard click are not blocked", () => {
  const f=fixture(), {handlers:h,event:e}=f;
  h.onPointerDown(e(260,200)); h.onPointerMove(e(170,202)); h.onPointerUp(e(170,202));
  h.onClickCapture(e(170,202,{detail:0})); assert.equal(f.prevented(),0);
  h.onPointerDown(e(100,200)); h.onPointerUp(e(100,200)); h.onClickCapture(e(100,200));
  assert.equal(f.prevented(),0);
});
test("pinch or interrupted touch resets the drag", () => {
  const f=fixture(), {handlers:h,event:e}=f;
  h.onPointerDown(e(260,200)); h.onPointerDown(e(240,200,{isPrimary:false,pointerId:2})); h.onPointerMove(e(100,200));
  assert.equal(f.rail.scrollLeft,0);
  h.onPointerDown(e(260,200)); h.onPointerCancel(e(260,200)); h.onPointerMove(e(100,200));
  assert.equal(f.rail.scrollLeft,0);
});
test("desktop retains native behavior", () => {
  const f=fixture(false), {handlers:h,event:e}=f;
  h.onPointerDown(e(260,200)); h.onPointerMove(e(100,200)); h.onPointerUp(e(100,200));
  assert.equal(f.rail.scrollLeft,0);
});
