import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Instagram, Linkedin, Menu, MessageCircle, Phone, Star, X, Youtube } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import Hero360 from "../components/dx/Hero360.jsx";
import { CountUp, Reveal, SectionHead, Tilt } from "../components/dx/ui.jsx";
import { createHorizontalTouchRail } from "../utils/horizontalTouchRail.mjs";
import {
  heroWords, courseTrust, homeCourses, dash, trustCards, stories, companyRow1, companyRow2,
  testimonials, roadmap, roadStats,
} from "../constants/homeData.js";
import "../styles/dx.css";

const PHONE = "+91 7977508768";
const WA = "918591719044";
const TRUST_ICON = { instagram: Instagram, youtube: Youtube, linkedin: Linkedin, community: MessageCircle };

function WordRotator() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % heroWords.length), 2200);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="dx-rot">
      <AnimatePresence mode="wait">
        <motion.span key={i} initial={{ y: "70%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-70%", opacity: 0 }} transition={{ duration: 0.4 }}>
          {heroWords[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Blueprint() {
  const draw = (d) => ({ initial: { pathLength: 0, opacity: 0 }, animate: { pathLength: 1, opacity: 1 }, transition: { duration: 2.6, delay: d, ease: "easeInOut" } });
  const comb = Array.from({ length: 26 }, (_, k) => { const x = 60 + k * 30; const y = 330 - 90 * Math.sin((k / 25) * Math.PI); return [x, y, 8 + 26 * Math.sin((k / 25) * Math.PI)]; });
  return (
    <svg className="dx-blueprint" viewBox="0 0 860 420" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <motion.path d="M40 330 C 220 120, 560 60, 830 320" stroke="#0D92DB" strokeWidth="2" {...draw(0.3)} />
      <motion.path d="M40 360 C 240 190, 560 150, 830 350" stroke="#FFEB3A" strokeWidth="1.4" strokeDasharray="6 8" {...draw(0.9)} />
      <motion.path d="M40 300 C 260 80, 600 30, 830 290" stroke="#ffffff" strokeOpacity=".35" strokeWidth="1.2" {...draw(1.4)} />
      {comb.map(([x, y, l], k) => (
        <motion.line key={k} x1={x} x2={x} y1={y} y2={y - l} stroke="#0D92DB" strokeWidth="1.2" initial={{ opacity: 0 }} animate={{ opacity: 0.7 }} transition={{ delay: 2 + k * 0.05 }} />
      ))}
    </svg>
  );
}

function Nav({ user, dashLink }) {
  const [hide, setHide] = useState(false);
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const { scrollY, scrollYProgress } = useScroll();
  const bar = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  const last = useRef(0);
  useEffect(() => {
    const off = scrollY.on("change", (y) => { setHide(y > last.current && y > 260); setSolid(y > 24); last.current = y; });
    return () => off();
  }, [scrollY]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);
  const links = [["Home", "#top"], ["About", "#about"], ["Courses", "#courses"], ["Contact Us", "#footer"], ["Social Media Trust", "#trust-verified"]];
  const firstName = user?.name?.split(" ")[0] || "";
  return (
    <>
      <motion.i className="dx-pbar" style={{ scaleX: bar }} />
      <header className={`dx-nav ${solid ? "solid" : ""} ${hide && !open ? "hide" : ""}`}>
        <div className="dx-wrap dx-nav-in">
          <a href="#top" className="dx-logo"><img src="/images/real_dct_logo.png" alt="Digital CAD Training" /></a>
          <nav className="dx-links">{links.map(([t, h]) => <a key={t} href={h}>{t}</a>)}</nav>
          <div className="dx-nav-right">
            <a className="dx-phone" href="tel:+917977508768" aria-label="Call Digital CAD Training"><Phone size={16} />{PHONE}</a>
            {user ? (
              <a href={dashLink} className="dx-user"><span>{firstName[0]?.toUpperCase()}</span>{firstName}</a>
            ) : (
              <a href="/auth/login" className="dx-login">Login</a>
            )}
          </div>
          <button className="dx-burger" aria-label="Toggle menu" onClick={() => setOpen((v) => !v)}>{open ? <X /> : <Menu />}</button>
        </div>
      </header>
      <AnimatePresence>
        {open && (
          <motion.div className="dx-drawer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {[["Home", "#top"], ["About", "#about"], ["Courses", "#courses"], ["Contact Us", "#footer"]].map(([t, h], k) => (
              <motion.a key={t} href={h} onClick={() => setOpen(false)} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.06 * k }}>{t}</motion.a>
            ))}
            <motion.a href="/auth/tutor-register" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }}>Tutor</motion.a>
            <div className="dx-drawer-bot">
              <a href="tel:+917977508768" className="dx-btn ghost"><Phone size={16} />{PHONE}</a>
              {user ? <a href={dashLink} className="dx-btn pri">{firstName}</a> : <a href="/auth/login" className="dx-btn pri">Login</a>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function useTouchRailHandlers() {
  const handlers = useRef(null);
  if (!handlers.current) handlers.current = createHorizontalTouchRail();
  return handlers.current;
}

function Courses({ goDemo }) {
  const rail = useRef(null);
  const touchHandlers = useTouchRailHandlers();
  const slide = (direction) => {
    const el = rail.current;
    if (!el) return;
    const gap = parseFloat(window.getComputedStyle(el).columnGap) || 0;
    const step = (el.firstElementChild?.clientWidth || el.clientWidth) + gap;
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };
  return (
    <section className="dx-sec" id="courses">
      <div className="dx-wrap">
        <SectionHead eyebrow="CADPOINT Authorized Partner • PAN India MNC/OEM Hiring Direction" title="Industry-Focused Mechanical" accent="Engineering Courses"
          sub="Courses designed to give 2–3 years experience-level project confidence with MNC, OEM and Tier-1 supplier career direction." />
        <div className="dx-trust-strip">
          {courseTrust.map(([a, b], k) => (
            <Reveal key={a} delay={k * 0.07}><div><strong>{a}</strong><span>{b}</span></div></Reveal>
          ))}
        </div>
        <div className="dx-course-controls" aria-label="Browse courses">
          <span>Browse courses</span>
          <div>
            <button type="button" aria-label="Previous course" onClick={() => slide(-1)}><ChevronLeft size={20} /></button>
            <button type="button" aria-label="Next course" onClick={() => slide(1)}><ChevronRight size={20} /></button>
          </div>
        </div>
        <div className="dx-grid4 dx-snap" ref={rail} {...touchHandlers}>
          {homeCourses.map((c, k) => (
            <Reveal key={c.slug} delay={k * 0.08}>
              <Tilt className="dx-course">
                <div className="dx-course-img">
                  <img src={c.img} alt={c.title} loading="lazy" />
                  <span className="dx-badge">{c.badge}</span>
                </div>
                <div className="dx-course-body">
                  <small>{c.authority}</small>
                  <h3>{c.title}</h3>
                  <p>{c.desc}</p>
                  <div className="dx-rate"><b>{c.rating}</b><span className="stars">★★★★★</span><i>•</i><em>{c.pkg}</em></div>
                  <div className="dx-inc">Includes:</div>
                  <ul>{c.feats.map((f) => <li key={f}><Check size={15} />{f}</li>)}</ul>
                  <button type="button" className="dx-btn pri full" onClick={() => goDemo(`/courses/${c.slug}`)}>Watch Free Demo <ArrowRight size={17} /></button>
                </div>
              </Tilt>
            </Reveal>
          ))}
        </div>
        <Reveal><p className="dx-note">Students can review complete syllabus, projects, package guidance and hiring direction before registration.</p></Reveal>
      </div>
    </section>
  );
}

const DASH_VIEWS = {
  sessions: (
    <div className="dx-dv">
      <h5>All Sessions</h5>
      <div className="card"><b>Plastic Product Design Course Session 1</b><p>Topic : CATIA Surfacing Session 01</p>
        <div className="meta"><div><span>Session Date</span>19/06/2025</div><div><span>Session Time</span>8:00 PM To 9:30 PM</div></div>
        <div className="row"><span>Assignment ›</span><span>Ask a Question ›</span></div><div className="go">Go to Session</div></div>
    </div>
  ),
  syllabus: (
    <div className="dx-dv">
      <h5>Syllabus Progress</h5>
      <div className="card">
        {[["CATIA Surfacing", "Completed", 100], ["Tooling Direction", "In Progress", 58], ["B-Side Features", "Upcoming", 20]].map(([a, b, w]) => (
          <div key={a} className="prog"><div><span>{a}</span><strong>{b}</strong></div><i><u style={{ width: `${w}%` }} /></i></div>
        ))}
      </div>
    </div>
  ),
  assignments: (
    <div className="dx-dv">
      <h5>Assignments &amp; Feedback</h5>
      <div className="card"><div className="top"><b>Door Trim B-Side Task</b><em>Due Today</em></div>
        <p>Submit CAD file with ribs, dog house, locator and draft check screenshots.</p><div className="fb">Tutor Feedback: Improve rib thickness and mounting clearance.</div></div>
    </div>
  ),
  queries: (
    <div className="dx-dv">
      <h5>My Queries</h5>
      <div className="card"><b>How to decide tooling direction for this door trim?</b>
        <p>Tutor Reply: Check main Class-A face normal, undercut areas and slider requirement.</p><span className="ok">Resolved</span></div>
    </div>
  ),
};

function Dashboard() {
  const [a, setA] = useState("sessions");
  return (
    <section className="dx-sec dark">
      <div className="dx-wrap dx-dash">
        <div>
          <Reveal><h2 className="dx-dash-title">Smartly Designed Student<br />Learning Dashboard</h2></Reveal>
          <div className="dx-acc">
            {dash.map((d) => (
              <Reveal key={d.key}>
                <div className={`item ${a === d.key ? "open" : ""}`}>
                  <button type="button" onClick={() => setA(d.key)}>{d.title}<span>{a === d.key ? "−" : "+"}</span></button>
                  <motion.div initial={false} animate={{ height: a === d.key ? "auto" : 0, opacity: a === d.key ? 1 : 0 }} transition={{ duration: 0.35 }} style={{ overflow: "hidden" }}><p>{d.body}</p></motion.div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
        <Reveal x={40} y={0}>
          <div className="dx-mock" aria-label="Interactive student dashboard preview">
            <div className="bar"><i /><i /><i /></div>
            <div className="body">
              <aside>
                <b>▦ Dashboard</b>
                {[["sessions", "Sessions"], ["assignments", "Assignments"], ["syllabus", "Syllabus"], ["queries", "My Queries"]].map(([k, t]) => (
                  <button key={k} type="button" className={a === k ? "on" : ""} onClick={() => setA(k)}>{t}</button>
                ))}
              </aside>
              <main>
                <div className="banner"><div><h4>Got Questions?</h4><p>We are here to help you!</p><span>Ask a question</span></div></div>
                <AnimatePresence mode="wait"><motion.div key={a} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28 }}>{DASH_VIEWS[a]}</motion.div></AnimatePresence>
              </main>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Trust() {
  return (
    <section className="dx-sec soft" id="about">
      <div className="dx-wrap" id="trust-verified">
        <SectionHead eyebrow="TRUSTED LEARNING COMMUNITY" title="Trusted Digital CAD Training" accent="Community"
          sub="Since 2018, students have followed Digital CAD Training across social platforms, WhatsApp groups and professional communities for CAD, automotive design and placement-oriented guidance." />
        <div className="dx-grid4 dx-g2">
          {trustCards.map((c, k) => {
            const Ic = TRUST_ICON[c.k];
            const inner = (
              <>
                <span className="ico"><Ic size={26} /></span>
                <div className="cnt"><CountUp to={c.n} /><sup>{c.s}</sup></div>
                <h3>{c.h}</h3><p>{c.p}</p>
              </>
            );
            return (
              <Reveal key={c.k} delay={k * 0.08}>
                {c.href ? <Tilt as="a" href={c.href} target="_blank" rel="noopener noreferrer" className={`dx-tcard ${c.k}`}>{inner}</Tilt> : <Tilt className={`dx-tcard ${c.k}`}>{inner}</Tilt>}
              </Reveal>
            );
          })}
        </div>
        <Reveal>
          <a className="dx-mentor" href="https://www.linkedin.com/in/balkrishnadhuri" target="_blank" rel="noopener noreferrer">
            <div className="l"><div className="av">BD</div>
              <div><span>LEAD MENTOR &amp; FOUNDER</span><h3>Mr. Balkrishna Dhuri</h3><p>Automotive Product Design Expert • 12+ Years Domain Industry Experience</p></div></div>
            <div className="b"><Linkedin size={22} /><div><strong>LinkedIn Profile</strong><small>View Profile ↗</small></div></div>
          </a>
        </Reveal>
      </div>
    </section>
  );
}

function Stories() {
  const ref = useRef(null);
  const touchHandlers = useTouchRailHandlers();
  const slide = (d) => ref.current?.scrollBy({ left: d * 380, behavior: "smooth" });
  const WHITE_LOGOS = ["capgemini.svg", "tata-motors.svg", "segula.png", "shardamotors.png"];
  const logos = (row) => [...row, ...row].map((f, i) => <div key={i} className={`lg ${WHITE_LOGOS.includes(f) ? "inv" : ""}`}><img src={`/images/company/${f}`} alt="Company logo" loading="lazy" /></div>);
  return (
    <section className="dx-sec dark">
      <div className="dx-wrap">
        <SectionHead light title="Real Student" accent="Success Stories" sub="Freshers, quality engineers, drafters and CAD users who moved towards better design careers." />
        <div className="dx-stat3">{stories.map(([a, b]) => <Reveal key={b}><div><strong>{a}</strong><span>{b}</span></div></Reveal>)}</div>
        <p className="dx-mq-title">Our Students Are Placed In</p>
      </div>
      <div className="dx-mq"><div className="track r">{logos(companyRow1)}</div></div>
      <div className="dx-mq"><div className="track l">{logos(companyRow2)}</div></div>
      <div className="dx-wrap"><div className="dx-slide-ctl dark"><button type="button" onClick={() => slide(-1)} aria-label="Previous"><ChevronLeft /></button><button type="button" onClick={() => slide(1)} aria-label="Next"><ChevronRight /></button></div></div>
      <div className="dx-stories" ref={ref} {...touchHandlers}>
        {testimonials.map((t) => (
          <article key={t.name + t.company} className="dx-story">
            <div className="head">
              <img src={t.image} alt={t.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} />
              <div><b>{t.name}</b><span>{t.role}</span><em>{t.company}{t.city ? ` • ${t.city}` : ""}</em></div>
            </div>
            <div className="hike"><div><small>Before</small><b>{t.previousRole}</b><span>{t.previousPackage}</span></div><ArrowRight size={18} /><div className="now"><small>Now</small><b>{t.role}</b><span>{t.currentPackage}</span></div></div>
            <p>“{t.story}”</p>
            <div className="st"><Star size={14} fill="currentColor" /><Star size={14} fill="currentColor" /><Star size={14} fill="currentColor" /><Star size={14} fill="currentColor" /><Star size={14} fill="currentColor" /></div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Roadmap() {
  const ref = useRef(null);
  const [act, setAct] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 70%", "end 55%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 90, damping: 24 });
  useEffect(() => {
    const off = scrollYProgress.on("change", (v) => setAct(Math.min(roadmap.length - 1, Math.floor(v * roadmap.length * 1.02))));
    return () => off();
  }, [scrollYProgress]);
  return (
    <section className="dx-sec soft">
      <div className="dx-wrap">
        <SectionHead eyebrow="4-Month Career-Ready Roadmap" title="From CAD Basics To" accent="Job-Ready Design Engineer"
          sub="A structured 120-day journey designed to build skills, projects, interview confidence and job direction." />
        <div className="dx-stat4">{roadStats.map(([a, b], k) => <Reveal key={b} delay={k * 0.06}><div><strong>{a}</strong><span>{b}</span></div></Reveal>)}</div>
        <div className="dx-road" ref={ref}>
          <div className="line"><motion.i style={{ scaleY: fill }} /></div>
          {roadmap.map((r, k) => (
            <Reveal key={r.n} className={`stage ${k <= act ? "act" : ""}`}>
              <div className="pin">{r.n}</div>
              <div className="rc"><span className="days">{r.days}</span><h3>{r.t}</h3><p>{r.p}</p><div className="out">{r.o}</div></div>
            </Reveal>
          ))}
        </div>
        <Reveal>
          <div className="dx-cta">
            <div><h3>By the end, students are not just learning tools.</h3><p>They are building projects, resume confidence, interview readiness and practical design thinking.</p></div>
            <a href="#courses" className="dx-btn pri">Start This Roadmap <ArrowRight size={18} /></a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="dx-footer" id="footer">
      <div className="dx-wrap">
        <div className="dx-fbrand"><img src="/images/opt/dct-logo.webp" alt="Digital CAD Training" /><div><h3>Digital CAD Training</h3><p>Industry-focused CAD and automotive design training since 2018.</p></div></div>
        <div className="dx-fgrid">
          <div><h4>Office Address</h4><p>S13, Second Floor, Inspiria Mall,<br />Nigdi, PCMC,<br />Pune, Maharashtra, India.<br />Just look upwards to Inspiria Mall From Nigdi Bus Stop</p></div>
          <div><h4>Contact</h4><p>Phone: +91 7977508768<br />WhatsApp: +91 8591719044<br />Email: digitalcadtraining@gmail.com</p></div>
          <div><h4>Courses</h4><p>Plastic Product Design<br />BIW Product Design<br />Analysis With Ansys<br />Mould Design</p></div>
        </div>
        <div className="dx-fbot">© {new Date().getFullYear()} Digital CAD Training. All rights reserved.</div>
      </div>
    </footer>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const dashLink = !user ? "/auth/login" : user.role?.toUpperCase() === "ADMIN" ? "/admin/dashboard" : user.role?.toUpperCase() === "TUTOR" ? "/tutor/batches" : "/student/courses";
  const goDemo = (route) => { sessionStorage.setItem("dctScrollToDemo", "1"); navigate(`${route}#demo`); };
  return (
    <div className="dx-home" id="top">
      <Nav user={user} dashLink={dashLink} />
      <section className="dx-hero">
        <div className="dx-grid-bg" /><Blueprint /><i className="dx-glow g1" /><i className="dx-glow g2" />
        <div className="dx-wrap dx-hero-in">
          <div className="dx-hero-t">
            <h1><motion.span initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>Industry-Focused<br />Advanced <WordRotator /><br />Courses</motion.span></h1>
            <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.7 }}>
              Designed To Equip Engineers With Practical, Industry-Relevant Skills<br />Through Advanced, Real-World Domain Training.
            </motion.p>
            <motion.div className="dx-hero-cta" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.7 }}>
              <a href="#courses" className="dx-btn pri lg">Checkout Our Courses <ArrowRight size={19} /></a>
            </motion.div>
            <motion.ul className="dx-hero-pts" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>
              <li><Check size={15} />CADPOINT Authorized Partner</li><li><Check size={15} />Since 2018</li><li><Check size={15} />3000+ Careers Built</li>
            </motion.ul>
          </div>
          <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, duration: 0.9 }}><Hero360 /></motion.div>
        </div>
      </section>
      <Courses goDemo={goDemo} />
      <Dashboard />
      <Trust />
      <Stories />
      <Roadmap />
      <Footer />
      <div className="dx-mbar">
        <a href="tel:+917977508768"><Phone size={18} />Call</a>
        <a href={`https://wa.me/${WA}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />WhatsApp</a>
        <a href="#courses" className="main">Courses <ArrowRight size={16} /></a>
      </div>
    </div>
  );
}

