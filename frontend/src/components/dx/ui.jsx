import { useEffect, useRef, useState } from "react";
import { motion, useInView, animate } from "framer-motion";

export const EASE = [0.2, 0.7, 0.2, 1];

export function Reveal({ children, delay = 0, y = 36, x = 0, className = "", as = "div", ...rest }) {
  const M = motion[as] || motion.div;
  return (
    <M className={className} initial={{ opacity: 0, y, x }} whileInView={{ opacity: 1, y: 0, x: 0 }}
      viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.8, delay, ease: EASE }} {...rest}>
      {children}
    </M>
  );
}

export function CountUp({ to, suffix = "", dec = 0 }) {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!seen) return undefined;
    const c = animate(0, to, { duration: 1.8, ease: "easeOut", onUpdate: (v) => setN(v) });
    return () => c.stop();
  }, [seen, to]);
  return <span ref={ref}>{n.toFixed(dec)}{suffix}</span>;
}

export function Tilt({ children, className = "", as: Tag = "div", max = 6, ...rest }) {
  const ref = useRef(null);
  const move = (e) => {
    if (!window.matchMedia("(hover:hover)").matches || !ref.current) return;
    const b = ref.current.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width;
    const y = (e.clientY - b.top) / b.height;
    const s = ref.current.style;
    s.setProperty("--mx", `${x * 100}%`);
    s.setProperty("--my", `${y * 100}%`);
    s.transform = `perspective(900px) rotateY(${(x - 0.5) * max}deg) rotateX(${(0.5 - y) * max}deg) translateY(-6px)`;
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ""; };
  return <Tag ref={ref} className={`dx-tilt ${className}`} onMouseMove={move} onMouseLeave={leave} {...rest}>{children}</Tag>;
}

export function SectionHead({ eyebrow, title, accent, sub, light = false, align = "center" }) {
  return (
    <Reveal className={`dx-head ${light ? "light" : ""} ${align}`}>
      {eyebrow && <span className="dx-eyebrow">{eyebrow}</span>}
      <h2>{title} {accent && <em>{accent}</em>}</h2>
      {sub && <p>{sub}</p>}
    </Reveal>
  );
}
