import { useEffect, useMemo, useRef, useState } from "react";
import { hotspots } from "../../constants/homeData.js";

/* Frames with double-exposure transitions are skipped so the rotation looks clean */
const SKIP = new Set([3, 4, 8, 23, 27, 28]);
const NUMS = Array.from({ length: 30 }, (_, i) => i + 1).filter((n) => !SKIP.has(n));
const src = (n) => `/images/interier360/frame-${String(n).padStart(2, "0")}.jpg`;

export default function Hero360() {
  const [i, setI] = useState(0);
  const [hint, setHint] = useState(true);
  const auto = useRef(true);
  const drag = useRef(null);
  const resume = useRef(null);
  const total = NUMS.length;

  useEffect(() => { NUMS.forEach((n) => { const im = new Image(); im.src = src(n); }); }, []);
  useEffect(() => {
    const t = setInterval(() => { if (auto.current) setI((v) => (v + 1) % total); }, 160);
    return () => clearInterval(t);
  }, [total]);

  const pause = () => {
    auto.current = false;
    window.clearTimeout(resume.current);
    resume.current = window.setTimeout(() => { auto.current = true; }, 3500);
  };
  const down = (e) => { drag.current = { x: e.clientX, i }; pause(); setHint(false); e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = (e) => {
    if (!drag.current) return;
    const steps = Math.round((e.clientX - drag.current.x) / 14);
    setI((((drag.current.i - steps) % total) + total) % total);
  };
  const up = () => { drag.current = null; };
  const go = (n) => { pause(); setHint(false); setI(Math.max(0, NUMS.indexOf(NUMS.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a))))); };
  const cur = NUMS[i];
  const active = useMemo(() => hotspots.findIndex((h) => Math.abs(h.frame - cur) <= 2), [cur]);

  const label = active >= 0 ? hotspots[active].label : "";
  return (
    <div className="dx-360">
      <div className="dx-360-ring" aria-hidden="true" />
      <div className="dx-360-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}
        role="img" aria-label="Premium car interior 360 viewer">
        <img src={src(cur)} alt="Premium SUV interior 360 view" draggable="false" />
        <span className="dx-360-badge">360°</span>
        {label && <span key={label} className="dx-360-tag"><i />{label}</span>}
        {hint && <span className="dx-360-hint">‹ drag / swipe ›</span>}
        <div className="dx-360-chips" onPointerDown={(e) => e.stopPropagation()}>
          {hotspots.map((h, k) => (
            <button key={h.label} type="button" className={active === k ? "on" : ""} onClick={() => go(h.frame)}>{h.label}</button>
          ))}
        </div>
        <div className="dx-360-progress"><i style={{ width: `${((i + 1) / total) * 100}%` }} /></div>
      </div>
    </div>
  );
}
