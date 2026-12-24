import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { courseApi } from "../../services/api.js";
import "../../styles/dx-course.css";
import { useDxMotion } from "../../utils/dxMotion.js";

const C = {
  navy: "#08072D",
  blue: "#0D92DB",
  blue2: "#037EC4",
  blueDark: "#024981",
  lightBg: "#E5F2F9",
  dark: "#1F1A17",
  text: "#2E3338",
  muted: "#6A6B6D",
  border: "#D9E6EF",
  yellow: "#FFEB3A",
};

const DEFAULT_COMPANIES = [
  "Tata Technologies",
  "Tata Motors",
  "Mahindra & Mahindra",
  "Maruti Suzuki",
  "Hyundai Motors",
  "Toyota Kirloskar",
  "Honda Cars",
  "Mercedes-Benz R&D",
  "BMW Group India",
  "Volkswagen Group",
  "Skoda Auto Volkswagen",
  "Renault Nissan",
  "Stellantis",
  "Ashok Leyland",
  "Bajaj Auto",
  "TVS Motor",
  "Hero MotoCorp",
  "Royal Enfield",
  "Ather Energy",
  "Ola Electric",
  "Magna",
  "Faurecia",
  "Forvia",
  "Plastic Omnium",
  "Yanfeng",
  "Motherson",
  "Varroc",
  "Uno Minda",
  "Lumax",
  "Bosch",
  "Continental",
  "ZF",
  "Valeo",
  "Lear Corporation",
  "Adient",
  "Visteon",
  "Aptiv",
  "Denso",
  "Schaeffler",
  "L&T Technology Services",
  "Tata Elxsi",
  "KPIT",
  "Capgemini Engineering",
  "Caresoft Global",
  "Hinduja Tech",
  "Neilsoft",
  "EDAG",
  "Segula Technologies",
  "Quest Global",
];

const DEFAULT_INFO_ITEMS = [
  {
    title: "Learn in both CATIA V5 + UGNX software",
    text: "45 syllabus topics in CATIA V5 + 10 projects in CATIA + 5 projects in NX.",
  },
  {
    title: "Live + lifetime recording",
    text: "100% live Zoom sessions alternative days + recording access for lifetime revision.",
  },
];

const PAGE_CSS = "";

function asset(path = "") {
  if (!path) return "";
  if (path.startsWith("http") || path.startsWith("/")) return path;
  const opt = path.match(/^images\/Projects\/(p\d+-(?:cad|car))\.png$/);
  if (opt) return `${import.meta.env.BASE_URL}images/opt/Projects/${opt[1]}.webp`;
  return `${import.meta.env.BASE_URL}${path}`;
}

function formatINR(value) {
  return Number(value || 0).toLocaleString("en-IN");
}

function formatDate(value) {
  if (!value) return "New batch opening soon";
  try {
    return new Date(value).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return "New batch opening soon";
  }
}

function formatShortDate(value) {
  if (!value) return "TBD";
  return new Date(value).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function addDays(value, days) {
  if (!value) return null;
  const d = new Date(value);
  d.setDate(d.getDate() + days);
  return d;
}

function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return `${minutes}m ${seconds}s`;
}

function getOfferState(batch, now = new Date()) {
  if (!batch?.offer_start_at || !batch?.offer_end_at)
    return { visible: false, phase: "none" };
  const start = new Date(batch.offer_start_at);
  const end = new Date(batch.offer_end_at);
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end <= start
  )
    return { visible: false, phase: "none" };
  if (now < start) {
    return {
      visible: true,
      phase: "scheduled",
      title: `${batch.offer_name || "Offer"} starts in`,
      time: formatCountdown(start.getTime() - now.getTime()),
      copy: "Special price is scheduled. Register quickly when the timer starts.",
      progress: 0,
    };
  }
  if (now <= end) {
    const total = end.getTime() - start.getTime();
    const remaining = end.getTime() - now.getTime();
    return {
      visible: true,
      phase: "live",
      title: `${batch.offer_name || "Offer"} ends in`,
      time: formatCountdown(remaining),
      copy: "FOMO deal is live now. Lock your seat before this price closes.",
      progress: total
        ? Math.min(100, Math.max(0, ((total - remaining) / total) * 100))
        : 100,
    };
  }
  return { visible: false, phase: "expired" };
}

function getEmiPlan(batchStartDate, currentPrice) {
  const registrationFee = 999;
  const remaining = Math.max(0, Number(currentPrice || 0) - registrationFee);
  const firstEmi = Math.ceil(remaining / 2);
  const secondEmi = Math.max(0, remaining - firstEmi);
  const firstDate = addDays(batchStartDate, 2);
  const secondDate = firstDate ? addDays(firstDate, 31) : null;
  return { registrationFee, firstEmi, secondEmi, firstDate, secondDate };
}

function getYoutubeEmbedUrl(url = "") {
  const fallback = "https://www.youtube.com/embed/lrf4o-zlSKE";
  if (!url) return fallback;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) {
      const id = parsed.pathname.replace("/", "");
      return id ? `https://www.youtube.com/embed/${id}` : fallback;
    }
    if (parsed.hostname.includes("youtube.com")) {
      const id = parsed.searchParams.get("v");
      if (id) return `https://www.youtube.com/embed/${id}`;
      if (parsed.pathname.includes("/embed/")) return url;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function getNearestBatch(batches = []) {
  const now = new Date();

  const visibleStatuses = new Set([
    "APPROVED",
    "UPCOMING",
    "ACTIVE",
  ]);

  const validBatches = (batches || [])
    .filter((batch) => {
      if (!batch?.start_date) return false;

      const status = String(
        batch.status || "",
      ).toUpperCase();

      if (
        status &&
        !visibleStatuses.has(status)
      ) {
        return false;
      }

      const start = new Date(
        batch.start_date,
      );

      return !Number.isNaN(
        start.getTime(),
      );
    });

  /*
   * FIRST PRIORITY:
   * nearest FUTURE batch.
   *
   * This is the batch currently accepting
   * new admissions.
   */
  const futureBatches = validBatches
    .filter(
      (batch) =>
        new Date(
          batch.start_date,
        ).getTime() > now.getTime(),
    )
    .sort(
      (a, b) =>
        new Date(
          a.start_date,
        ).getTime() -
        new Date(
          b.start_date,
        ).getTime(),
    );

  if (futureBatches.length > 0) {
    return futureBatches[0];
  }

  /*
   * FALLBACK:
   * no future batch exists.
   *
   * Use ACTIVE batch first.
   */
  const activeBatch = validBatches
    .filter(
      (batch) =>
        String(
          batch.status || "",
        ).toUpperCase() ===
        "ACTIVE",
    )
    .sort(
      (a, b) =>
        new Date(
          b.start_date,
        ).getTime() -
        new Date(
          a.start_date,
        ).getTime(),
    )[0];

  if (activeBatch) {
    return activeBatch;
  }

  /*
   * LAST FALLBACK:
   * latest already-started batch.
   */
  return (
    validBatches
      .filter(
        (batch) =>
          new Date(
            batch.start_date,
          ).getTime() <=
          now.getTime(),
      )
      .sort(
        (a, b) =>
          new Date(
            b.start_date,
          ).getTime() -
          new Date(
            a.start_date,
          ).getTime(),
      )[0] || null
  );
}

function makeProjectPracticeSessions(
  projectLibrary = [],
  customPracticeSessions = [],
) {
  if (Array.isArray(customPracticeSessions) && customPracticeSessions.length)
    return customPracticeSessions;
  const fallback = [
    "Map Pocket Project",
    "Seat Recliner Cover Project",
    "Fuse Box Cover Project",
    "Front Bumper Project",
    "Door Trim Project",
    "B-Pillar Upper Project",
    "IP Trim Project",
    "Console Trim Project",
    "Cup Holder Project",
    "Armrest Project",
  ];
  const topics = (projectLibrary.length ? projectLibrary : fallback).slice(
    0,
    10,
  );
  return topics.map((topic, index) => ({
    no: 51 + index,
    title: topic.toLowerCase().includes("project") ? topic : `${topic} Project`,
    trainer: "Project Practice",
    category: "Project",
  }));
}

function SectionHead({ eyebrow, title, highlight, copy, center = false }) {
  return (
    <div
      className={center ? "dct-course-center-head" : "dct-course-section-head"}
    >
      {eyebrow && <span className="dct-course-label">{eyebrow}</span>}
      <h2 className="dct-course-section-title">
        {title} {highlight && <span>{highlight}</span>}
      </h2>
      {copy && <p className="dct-course-section-copy">{copy}</p>}
    </div>
  );
}

function RichAnswer({ answer }) {
  if (Array.isArray(answer))
    return (
      <ul>
        {answer.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
    );
  return <p>{answer}</p>;
}

const HERO_IMG = {
  "plastic-product-design": "/images/opt/courses/plastic.webp",
  "biw-product-design": "/images/opt/courses/biw.webp",
  "analysis-with-ansys": "/images/opt/courses/ansys.webp",
  "mould-design": "/images/opt/courses/mould.webp",
};
const TAB_ITEMS = [["top", "Overview"], ["roadmap", "Roadmap"], ["projects", "Projects"], ["demo", "Demo"], ["faq", "FAQ"]];

function CourseTabs() {
  const [active, setActive] = useState("top");
  useEffect(() => {
    const ids = TAB_ITEMS.map(([id]) => id);
    const onScroll = () => {
      let cur = "top";
      ids.forEach((id) => {
        const el = id === "top" ? null : document.getElementById(id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) cur = id;
      });
      setActive(cur);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const go = (id) => {
    if (id === "top") window.scrollTo({ top: 0, behavior: "smooth" });
    else document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <div className="dct-course-tabs" role="tablist">
      <div className="dct-course-shell dct-course-tabs-in">
        {TAB_ITEMS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={active === id} className={active === id ? "on" : ""} onClick={() => go(id)}>{label}</button>
        ))}
      </div>
    </div>
  );
}

const SKILL_COLORS = ["#0D92DB", "#12B5A6", "#7C5CFF", "#F59E0B", "#EF5DA8", "#22C55E"];

function WhoCanJoin({ items, onEnroll }) {
  const [sel, setSel] = useState(-1);
  return (
    <div className="dct-who">
      <div className="dct-who-caps">
        {items.map((item, i) => (
          <button key={item} type="button" aria-pressed={sel === i} className={`dct-who-cap ${sel === i ? "on" : ""}`} onClick={() => setSel(sel === i ? -1 : i)}>
            <span>{sel === i ? "✓" : i + 1}</span>{item}
          </button>
        ))}
      </div>
      <div className="dct-who-result" aria-live="polite">
        {sel >= 0 ? (
          <div key={sel} className="dct-who-msg">
            <div><b>You are eligible!</b><span>{items[sel]} can join this course.</span></div>
            <button type="button" className="dct-course-btn primary" onClick={onEnroll}>Register Now</button>
          </div>
        ) : (
          <p className="dct-who-hint">Tap your profile to check eligibility</p>
        )}
      </div>
    </div>
  );
}

function TrustCopy({ text }) {
  const [more, setMore] = useState(false);
  return (
    <>
      <p className={`dct-trust-copy ${more ? "open" : ""}`}>{text}</p>
      <button type="button" className="dct-trust-more" onClick={() => setMore(!more)}>{more ? "Show less" : "Read more"}</button>
    </>
  );
}

function TrustList({ proofs }) {
  const [open, setOpen] = useState(-1);
  return (
    <div className="dct-course-proof-list">
      {proofs.map((item, i) => (
        <div key={item.title} className={`dct-acc ${open === i ? "open" : ""}`}>
          <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
            <span className="tick">✓</span><strong>{item.title}</strong><i>+</i>
          </button>
          <div className="dct-acc-body"><div><p>{item.text}</p></div></div>
        </div>
      ))}
    </div>
  );
}

function SkillMeter({ items, onEnroll }) {
  const wrap = useRef(null);
  const rows = useRef([]);
  const pctEl = useRef(null);
  const [pop, setPop] = useState(false);
  useEffect(() => {
    let raf = 0;
    let fired = false;
    let started = false;
    const calc = () => {
      raf = 0;
      const el = wrap.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const start = vh * 0.82;
      const end = vh * 0.62;
      const p = Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height)));
      const n = items.length || 1;
      rows.current.forEach((row, i) => {
        if (!row) return;
        const f = Math.min(1, Math.max(0, p * n - i));
        row.style.setProperty("--f", f.toFixed(3));
        row.classList.toggle("ok", f >= 0.999);
        const pv = row.querySelector(".pv");
        if (pv) pv.textContent = `${Math.round(f * 100)}%`;
      });
      if (pctEl.current) pctEl.current.textContent = String(Math.round(p * 100));
      el.style.setProperty("--p", p.toFixed(3));
      el.classList.toggle("full", p >= 0.995);
      if (p > 0.02 && p < 0.95) started = true;
      if (p >= 0.995 && started && !fired) { fired = true; setPop(true); }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(calc); };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    calc();
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [items]);
  useEffect(() => {
    if (!pop) return undefined;
    const k = (e) => { if (e.key === "Escape") setPop(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [pop]);
  const dots = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: (i * 37) % 100, d: (i % 7) * 0.12, c: SKILL_COLORS[i % 6], r: (i * 53) % 360 })), []);
  return (
    <div className="dct-skill" ref={wrap}>
      <div className="dct-skill-top">
        <div className="big"><span ref={pctEl}>0</span><small>%</small></div>
        <div className="mid">
          <strong>Job-readiness meter</strong>
          <div className="track"><i /></div>
          <em>Scroll to build every skill</em><em className="done">100% skills covered. Job ready!</em>
        </div>
      </div>
      <div className="dct-skill-list">
        {items.map((it, i) => (
          <div key={it} className="dct-skill-row" ref={(el) => { rows.current[i] = el; }} style={{ "--c": SKILL_COLORS[i % SKILL_COLORS.length] }}>
            <div className="n"><span>{i + 1}</span><svg viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
            <div className="t">{it}</div>
            <b className="pv">0%</b>
            <div className="bar"><i /></div>
          </div>
        ))}
      </div>
      {pop && (
        <div className="dct-pop" role="dialog" aria-modal="true" onClick={() => setPop(false)}>
          <div className="dct-pop-card" onClick={(e) => e.stopPropagation()}>
            <div className="dct-confetti" aria-hidden="true">{dots.map((d, i) => <i key={i} style={{ left: `${d.x}%`, background: d.c, animationDelay: `${d.d}s`, transform: `rotate(${d.r}deg)` }} />)}</div>
            <div className="trophy">🏆</div>
            <h3>Congratulations!</h3>
            <p>You have covered 100% of the skills that make you job-ready in this course.</p>
            <div className="pop-act">
              <button type="button" className="dct-course-btn primary" onClick={() => { setPop(false); onEnroll(); }}>Register Now</button>
              <button type="button" className="dct-course-btn secondary" onClick={() => setPop(false)}>Keep Exploring</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CoursePage({ course }) {
  const navigate = useNavigate();
  const location = useLocation();
  useDxMotion();
  const [openFaq, setOpenFaq] = useState(0);
  const [activeRange, setActiveRange] = useState(0);
  const [companyPage, setCompanyPage] = useState(0);
  const [liveCourse, setLiveCourse] = useState(null);
  const [liveBatches, setLiveBatches] = useState([]);
  const [now, setNow] = useState(() => new Date());
  const [emiOpen, setEmiOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    courseApi
      .list()
      .then((res) => {
        if (!mounted) return;
        const found = (res.data || []).find(
          (item) => item.slug === course.slug,
        );
        if (!found) return;
        setLiveCourse(found);
        return courseApi.getBatches(found.id).then((batchRes) => {
          if (mounted) setLiveBatches(batchRes.data || []);
        });
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [course.slug]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const targetId = location.hash.replace("#", "");

    if (!targetId) {
      window.scrollTo({
        top: 0,
        behavior: "auto",
      });
      return;
    }

    let attempts = 0;
    let timeoutId;

    const scrollToTarget = () => {
      const target = document.getElementById(targetId);

      if (target) {
        const navHeight =
          document.querySelector(".dct-course-nav")?.offsetHeight || 72;

        const targetTop =
          target.getBoundingClientRect().top + window.scrollY - navHeight - 16;

        window.scrollTo({
          top: Math.max(0, targetTop),
          behavior: "smooth",
        });

        sessionStorage.removeItem("dctScrollToDemo");
        return;
      }

      attempts += 1;

      if (attempts < 15) {
        timeoutId = window.setTimeout(scrollToTarget, 100);
      }
    };

    timeoutId = window.setTimeout(scrollToTarget, 100);

    return () => window.clearTimeout(timeoutId);
  }, [location.pathname, location.hash, course.slug]);

  const projects = course.portfolioProjects || course.projects || [];
  const projectLibrary = course.projectLibrary || [];
  const sessions = course.syllabusSessions || [];

  const sessionRanges = useMemo(() => {
    const ranges = [];
    const firstFifty = sessions.slice(0, 50);
    for (let start = 0; start < firstFifty.length; start += 10) {
      const chunk = firstFifty.slice(start, start + 10);
      if (chunk.length)
        ranges.push({
          label: `Sessions ${chunk[0].no}–${chunk[chunk.length - 1].no}`,
          short: `${chunk[0].no}–${chunk[chunk.length - 1].no}`,
          items: chunk,
        });
    }
    const projectPractice = makeProjectPracticeSessions(
      projectLibrary,
      course.projectPracticeSessions || [],
    );
    if (projectPractice.length) {
      const firstNo = projectPractice[0]?.no || 51;
      const lastNo = projectPractice[projectPractice.length - 1]?.no || firstNo;
      ranges.push({
        label: `Sessions ${firstNo}–${lastNo}`,
        short: `${firstNo}–${lastNo}`,
        items: projectPractice,
      });
    }
    return ranges;
  }, [sessions, projectLibrary, course.projectPracticeSessions]);

  const faqs = course.courseFaqs || course.faqs || [];
  const placements = course.placements || [];
  const nearestBatch = getNearestBatch(liveBatches);

  const offerStart = nearestBatch?.offer_start_at
    ? new Date(nearestBatch.offer_start_at)
    : null;
  const offerEnd = nearestBatch?.offer_end_at
    ? new Date(nearestBatch.offer_end_at)
    : null;
  const hasOfferPrice =
    nearestBatch?.offer_price !== null &&
    nearestBatch?.offer_price !== undefined &&
    Number(nearestBatch.offer_price) > 0;

  const hasOfferSchedule = Boolean(offerStart) && Boolean(offerEnd);

  const isOfferLive = hasOfferSchedule
    ? now >= offerStart && now <= offerEnd
    : hasOfferPrice;

  const regularPrice = Number(
    nearestBatch?.regular_offer_price ||
      nearestBatch?.original_price ||
      course.regularOfferPrice ||
      course.regularPrice ||
      course.price ||
      29999,
  );

  const currentPrice =
    isOfferLive && hasOfferPrice
      ? Number(nearestBatch.offer_price)
      : regularPrice;
  const originalPrice = Number(
    nearestBatch?.original_price ||
      liveCourse?.original_price ||
      liveCourse?.slash_price ||
      course.slashPrice ||
      currentPrice,
  );
  const batchSlotText =
    nearestBatch?.time_slots?.length > 0
      ? nearestBatch.time_slots.join(", ")
      : "Batch timing will be updated soon";
  const offerName =
    nearestBatch?.offer_name ||
    liveCourse?.offer_name ||
    course.offerName ||
    "Limited Batch Offer";
  const offerState = getOfferState(nearestBatch, now);
  const emiPlan = getEmiPlan(nearestBatch?.start_date, currentPrice);
  const saved = Math.max(0, originalPrice - currentPrice);
  const discount = originalPrice
    ? Math.round((saved / originalPrice) * 100)
    : 0;
  const displayBatchStartText = nearestBatch?.start_date
    ? formatDate(nearestBatch.start_date)
    : "New batch opening soon";
  const demoUrl =
    course.demoYoutubeUrl ||
    course.youtubeDemoUrl ||
    course.demoUrl ||
    "https://youtu.be/FzzOi9Shej0";
  const demoEmbedUrl = getYoutubeEmbedUrl(demoUrl);
  const companyList = placements.length >= 50 ? placements : DEFAULT_COMPANIES;
  const companyStart = companyPage * 10;
  const visibleCompanies = companyList.slice(companyStart, companyStart + 10);
  const nextCompanyPage = () =>
    setCompanyPage((page) =>
      (page + 1) * 10 >= companyList.length ? 0 : page + 1,
    );
  const handleEnroll = () => navigate(`/auth/register?course=${course.slug}`);
  const offerInfoItems = course.offerInfoItems || DEFAULT_INFO_ITEMS;

  return (
    <div className="dct-course-page">
      <style>{PAGE_CSS}</style>
      <nav className="dct-course-nav">
        <div className="dct-course-shell dct-course-nav-inner">
          <button
            className="dct-course-logo"
            onClick={() => navigate("/", { replace: true })}
            type="button"
          >
            <img
              src="/images/real_dct_logo.png"
              alt="Digital CAD Training"
              className="nav-logo-img"
            />
          </button>
          <div className="dct-course-nav-links">
            <button
              onClick={() => navigate("/", { replace: true })}
              type="button"
            >
              Home
            </button>
            <a href="#roadmap">Roadmap</a>
            <a href="#projects">Projects</a>
            <a href="#demo">Watch Demo</a>
            <a href="#faq">FAQ</a>
            <a
              href="tel:+917977508768"
              aria-label="Call Digital CAD Training"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "10px",
                textDecoration: "none",
                flexShrink: 0,
                marginLeft: "8px",
              }}
            >
              <span
                style={{
                  width: "46px",
                  height: "46px",
                  borderRadius: "50%",
                  background: "#111111",
                  color: "#ffffff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "30px",
                  lineHeight: 1,
                  flexShrink: 0,
                }}
              >
                ☎
              </span>

              <span
                style={{
                  color: "#0667c8",
                  fontSize: "20px",
                  fontWeight: 800,
                  lineHeight: 1,
                  whiteSpace: "nowrap",
                }}
              >
                +91 7977508768
              </span>
            </a>
            <button
              onClick={handleEnroll}
              className="dct-course-nav-cta"
              type="button"
            >
              Register Now
            </button>
          </div>
        </div>
      </nav>

      <section className="dct-course-hero">
        <div className="dct-course-hero-media" aria-hidden="true">
          <img src={HERO_IMG[course.slug] || "/images/opt/courses/plastic.webp"} alt="" />
        </div>
        <div className="dct-course-shell dct-course-hero-inner">
          <div>
            {course.badge && (
              <div className="dct-course-kicker">{course.badge}</div>
            )}
            <span className="dct-course-eyebrow">
              {course.eyebrow || "Automotive Design Career Program"}
            </span>
            <h1 className="dct-course-title">{course.name}</h1>
            <h2 className="dct-course-tagline">{course.tagline}</h2>
            <p className="dct-course-desc">
              {course.heroCopy ||
                "Practical automotive design training with live sessions, industry projects, portfolio guidance and placement-focused interview preparation."}
            </p>
            <div className="dct-course-actions">
              <button
                type="button"
                onClick={handleEnroll}
                className="dct-course-btn primary"
              >
                Register Now
              </button>
              <a className="dct-course-btn secondary" href="#roadmap">
                View Roadmap
              </a>
            </div>
            <div className="dct-course-pills dct-course-pills-premium">
              <span className="dct-course-pill">
                <span className="dct-course-stars">★★★★★</span>
                <strong>4.9 rating</strong>
              </span>
              <span className="dct-course-pill">
                <strong>312 reviews</strong>
              </span>
              <span className="dct-course-pill">
                <strong>1000+ learnt and placed</strong>
              </span>
            </div>
          </div>

          <aside className="dct-course-offer-card">
            <div className="dct-course-offer-top">
              <span className="dct-course-offer-label">{offerName}</span>
              {discount > 0 && (
                <span className="dct-course-save">Save {discount}%</span>
              )}
            </div>
            <div className="dct-course-price-row">
              <span className="dct-course-price">
                ₹{formatINR(currentPrice)}
              </span>
              {originalPrice > currentPrice && (
                <span className="dct-course-slash">
                  ₹{formatINR(originalPrice)}
                </span>
              )}
            </div>
            {saved > 0 && (
              <p className="dct-course-saving">
                You save ₹{formatINR(saved)} on current admission.
              </p>
            )}
            {offerState.visible && (
              <div className={`dct-course-fomo ${offerState.phase}`}>
                <div className="dct-course-fomo-top">
                  <span className="dct-course-fomo-kicker">
                    {offerState.phase === "scheduled"
                      ? "⏳ Offer Scheduled"
                      : "🔥 FOMO Deal Live"}
                  </span>
                  <span className="dct-course-fomo-time">
                    {offerState.time}
                  </span>
                </div>
                <p className="dct-course-fomo-copy">
                  <strong>{offerState.title}</strong> · {offerState.copy}
                </p>
                <div className="dct-course-fomo-track">
                  <div
                    className="dct-course-fomo-fill"
                    style={{ width: `${offerState.progress}%` }}
                  />
                </div>
              </div>
            )}
            <div className="dct-course-emi">
              <button
                type="button"
                className="dct-course-emi-btn"
                onClick={() => setEmiOpen((v) => !v)}
              >
                <span>YES, EMI available</span>
                <span>{emiOpen ? "−" : "+"}</span>
              </button>
              {emiOpen && (
                <div className="dct-course-emi-panel">
                  <div className="dct-course-emi-row">
                    <span>Lock price now</span>
                    <strong>₹{formatINR(emiPlan.registrationFee)}</strong>
                  </div>
                  <div className="dct-course-emi-row">
                    <span>
                      First EMI · {formatShortDate(emiPlan.firstDate)}
                    </span>
                    <strong>₹{formatINR(emiPlan.firstEmi)}</strong>
                  </div>
                  <div className="dct-course-emi-row">
                    <span>
                      Second EMI · {formatShortDate(emiPlan.secondDate)}
                    </span>
                    <strong>₹{formatINR(emiPlan.secondEmi)}</strong>
                  </div>
                  <p className="dct-course-emi-note">
                    Course enrollment is subject to timely EMI payments on shown
                    dates.
                  </p>
                </div>
              )}
            </div>
            <div className="dct-course-offer-actions">
              <button
                type="button"
                onClick={handleEnroll}
                className="dct-course-btn primary"
              >
                Register / Enroll Now
              </button>
            </div>
            <div className="dct-course-info-panel">
              {offerInfoItems.map((item) => (
                <div className="dct-course-info-item" key={item.title}>
                  <strong>{item.title}</strong>
                  <span>{item.text}</span>
                </div>
              ))}
              <div className="dct-course-info-item">
                <strong>Live session fixed slot</strong>
                <span>{batchSlotText}</span>
              </div>
              <div className="dct-course-info-item">
                <strong>New Batch Starts</strong>
                <span>{displayBatchStartText}</span>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <div className="dct-course-stats-strip">
        <div className="dct-course-shell dct-course-stats-grid">
          <div className="dct-course-stat">
            <strong>{course.duration}</strong>
            <span>Job-focused duration</span>
          </div>
          <div className="dct-course-stat">
            <strong>{course.sessions}</strong>
            <span>Live + recorded sessions</span>
          </div>
          <div className="dct-course-stat">
            <strong>{course.projectCount || projects.length}</strong>
            <span>Industry portfolio projects</span>
          </div>
          <div className="dct-course-stat">
            <strong>{course.packageRange || "3–16 LPA"}</strong>
            <span>Package guidance range</span>
          </div>
        </div>
      </div>

      <CourseTabs />
      <section className="dct-course-section alt">
        <div className="dct-course-shell">
          <div className="dct-course-trust-grid">
            <div className="dct-course-trust-panel">
              <span className="dct-course-trust-eyebrow">
                Trust before registration
              </span>
              <h2>Built for students who want real hiring confidence.</h2>
              <TrustCopy text={course.trustCopy || "Course outcomes, projects and interview preparation are aligned to practical automotive company expectations."} />
              <div className="dct-course-trust-mini-stats">
                <div>
                  <strong>{course.trustYears || "7+"}</strong>
                  <span>Years trust connection</span>
                </div>
                <div>
                  <strong>PAN India</strong>
                  <span>MNC / OEM / Tier-1 network</span>
                </div>
                <div>
                  <strong>{course.packageRange || "3–16 LPA"}</strong>
                  <span>Package guidance</span>
                </div>
              </div>
            </div>
            <TrustList proofs={course.trustProofs || []} />
          </div>
          <div className="dct-course-package-band">
            <div>
              <h3>Register after understanding the career path clearly.</h3>
              <p>
                {course.packageNote ||
                  "We show the course outcome, package guidance, company target segment and project roadmap before registration so students know what they are joining."}
              </p>
            </div>
            <button
              type="button"
              onClick={handleEnroll}
              className="dct-course-btn primary"
            >
              Register Now
            </button>
          </div>
        </div>
      </section>

      <section className="dct-course-section">
        <div className="dct-course-shell">
          <SectionHead
            eyebrow="Who can join"
            title="Built for engineers who want a"
            highlight="design career"
            copy="The course is structured for freshers, production/quality engineers, CAD users and mechanical professionals who want practical automotive project exposure."
          />
          <WhoCanJoin
            onEnroll={handleEnroll}
            items={course.whoCanJoin || ["Mechanical freshers", "Diploma engineers", "Production/Quality switchers", "CAD beginners", "Career gap students"]}
          />
        </div>
      </section>

      <section className="dct-course-section alt">
        <div className="dct-course-shell">
          <SectionHead
            eyebrow="Learning outcome"
            title="What you will be able to"
            highlight="do confidently"
            copy={course.outcomeSub || "Every topic is connected with practical CAD and automotive interview expectations."}
          />
          <SkillMeter items={course.outcomes || []} onEnroll={handleEnroll} />
        </div>
      </section>

      {sessionRanges.length > 0 && (
        <section id="roadmap" className="dct-course-section">
          <div className="dct-course-shell">
            <SectionHead
              center
              eyebrow="Complete syllabus"
              title={
                course.roadmapLabel ||
                `${course.sessions || sessions.length}-session training roadmap`
              }
              copy={
                course.roadmapCopy ||
                "Structured roadmap with live sessions and project practice as per course requirements."
              }
            />
            {course.syllabusPdf && (
              <div className="dct-course-syllabus-action">
                <a
                  className="dct-course-download-btn"
                  href={asset(course.syllabusPdf)}
                  download
                >
                  Download Complete Detailed Syllabus PDF
                </a>
              </div>
            )}
            <div className="dct-course-roadmap">
              <div className="dct-course-range-tabs">
                {sessionRanges.map((range, i) => (
                  <button
                    key={range.short}
                    className={`dct-course-range-tab ${activeRange === i ? "active" : ""}`}
                    onClick={() => setActiveRange(i)}
                    type="button"
                  >
                    {range.short}
                  </button>
                ))}
              </div>
              <div className="dct-course-session-list">
                {sessionRanges[activeRange]?.items.map((session) => (
                  <div
                    className="dct-course-session-row"
                    key={`${session.no}-${session.title}`}
                  >
                    <div className="dct-course-session-no">{session.no}</div>
                    <div>
                      <h4>{session.title}</h4>
                      <p>{session.trainer || "Industry Expert"}</p>
                    </div>
                    <span className="dct-course-session-chip">
                      {session.category}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {projects.length > 0 && (
        <section id="projects" className="dct-course-section dark">
          <div className="dct-course-shell">
            <SectionHead
              eyebrow="Portfolio projects"
              title="Project proof students can"
              highlight="show in interviews"
              copy="Real project practice helps students explain design thinking, CAD steps and project logic clearly."
            />
            <div className="dct-course-project-grid">
              {projects.map((project) => (
                <article
                  className="dct-course-project-card"
                  key={project.title}
                >
                  <div className="dct-course-project-visual">
                    <div className="dct-course-project-dual">
                      {project.frontImage && (
                        <div>
                          <span className="dct-course-project-image-label">
                            CAD View
                          </span>
                          <div className="dct-course-project-image-box">
                            <img
                              src={asset(project.frontImage)}
                              alt={`${project.title} CAD`}
                            />
                          </div>
                        </div>
                      )}
                      {project.backImage && (
                        <div>
                          <span className="dct-course-project-image-label">
                            Vehicle Reference
                          </span>
                          <div className="dct-course-project-image-box">
                            <img
                              src={asset(project.backImage)}
                              alt={`${project.title} vehicle reference`}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="dct-course-project-body">
                    <h3>{project.title}</h3>
                    <p>{project.desc || project.short}</p>
                    <div className="dct-course-project-meta">
                      <span>{project.area || project.tag}</span>
                      <span>Project {project.no}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <p className="dct-course-project-slider-note">
              Swipe / scroll to view all projects →
            </p>
          </div>
        </section>
      )}

      <section id="demo" className="dct-course-section">
        <div className="dct-course-shell">
          <div className="dct-course-demo-head">
            <span className="dct-course-label">Watch demo</span>
            <h2>
              Watch project demo <span>before registration</span>
            </h2>
            <p>
              Play the demo directly on this page and understand the project
              explanation style before joining.
            </p>
          </div>
          <div className="dct-course-video-frame">
            <iframe
              src={demoEmbedUrl}
              title="Digital CAD Training project demo"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
          <div className="dct-course-demo-open">
            <a href={demoUrl} target="_blank" rel="noreferrer">
              Open on YouTube
            </a>
          </div>
        </div>
      </section>

      <section className="dct-course-section alt">
        <div className="dct-course-shell">
          <SectionHead
            center
            eyebrow="Placement direction"
            title="Companies students prepare"
            highlight="for"
            copy="Known MNC, OEM, Tier-1 and engineering service companies are shown 10 at a time for easier mobile viewing."
          />
          <div className="dct-course-company-toolbar">
            <span>
              Showing {companyStart + 1}–
              {Math.min(companyStart + 10, companyList.length)} of{" "}
              {companyList.length} companies
            </span>
            <button
              className="dct-course-company-next"
              type="button"
              onClick={nextCompanyPage}
            >
              View{" "}
              {companyStart + 10 >= companyList.length
                ? "1–10"
                : `${companyStart + 11}–${Math.min(companyStart + 20, companyList.length)}`}{" "}
              Companies
            </button>
          </div>
          <div className="dct-course-company-grid">
            {visibleCompanies.map((company) => (
              <div className="dct-course-company" key={company}>
                {company}
              </div>
            ))}
          </div>
        </div>
      </section>

      {faqs.length > 0 && (
        <section id="faq" className="dct-course-section">
          <div className="dct-course-shell">
            <SectionHead
              center
              eyebrow="FAQs"
              title="Common questions before"
              highlight="registration"
            />
            <div className="dct-course-faq-list">
              {faqs.map((faq, index) => (
                <div
                  className={`dct-course-faq-item ${openFaq === index ? "open" : ""}`}
                  key={faq.q}
                >
                  <button
                    className="dct-course-faq-btn"
                    onClick={() => setOpenFaq(openFaq === index ? -1 : index)}
                    type="button"
                  >
                    <span>{faq.q}</span>
                    <span className="dct-course-faq-icon">+</span>
                  </button>
                  <div className="dct-course-faq-content">
                    <div className="dct-course-faq-answer">
                      <RichAnswer answer={faq.a} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="dct-course-bottom-cta">
        <div>
          <strong>{course.name}</strong>
          <span>
            {nearestBatch?.start_date
              ? `${new Date(nearestBatch.start_date) < now ? "Batch Started" : "New Batch Starts"}: ${displayBatchStartText}`
              : displayBatchStartText}
          </span>
        </div>
        <button
          className="dct-course-btn primary"
          type="button"
          onClick={handleEnroll}
        >
          Register
        </button>
      </div>
    </div>
  );
}
