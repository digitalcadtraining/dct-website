import { motion } from "framer-motion";
import "../../styles/dx-auth.css";

const CARDS = [
  { label: "Certification Rate", val: "95%" },
  { label: "Students Enrolled", val: "299+" },
  { label: "Course Progress", val: "78%", progress: true },
  { label: "Expert Mentors", val: "10+ yrs" },
  { label: "Real Projects", val: "45" },
  { label: "Hands-on", val: "100%" },
];

/* Compact trust chips shown on phones above the form */
export function AuthTrust() {
  return (
    <div className="dx-auth-trust">
      <span><b>95%</b> Certification Rate</span>
      <span><b>299+</b> Students Enrolled</span>
      <span><b>45</b> Real Projects</span>
      <span><b>100%</b> Hands-on</span>
    </div>
  );
}

export default function AuthHero() {
  return (
    <div className="dx-auth-hero">
      <div className="dx-auth-grid" />
      <i className="dx-auth-glow a" /><i className="dx-auth-glow b" />
      <div className="dx-auth-hero-in">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.7 }}>
          <h2>From Learning to<br /><span>Industry-Ready</span></h2>
          <p>Join 299+ students mastering CAD skills</p>
        </motion.div>
        <div className="dx-auth-cards">
          {CARDS.map((c, i) => (
            <motion.div key={c.label} className="dx-auth-card" style={{ animationDelay: `${-i * 0.7}s` }}
              initial={{ opacity: 0, scale: 0.9, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.08, duration: 0.5 }}>
              <small>{c.label}</small>
              <strong>{c.val}</strong>
              {c.progress && <div className="bar"><i /></div>}
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
