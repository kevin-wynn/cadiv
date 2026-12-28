import { useEffect, useState } from "react";
import {
  LEVELS,
  computeRiderXp,
  getRiderLevel,
  getNextLevel,
  type RiderXpInput,
  type RiderLevelDef,
} from "../../lib/levels";

// ════════════════════════════════════════════════════════════════
// TYPES (mirror what /api/insights returns, minimal subset)
// ════════════════════════════════════════════════════════════════

interface InsightsData {
  estimatedFtp: number | null;
  weeklyHours: number;
  weeklyDistance: number;
  consistencyScore: number;
  fitnessScore: number;
  totalDistanceMiles: number;
}

function toXpInput(d: InsightsData): RiderXpInput {
  return {
    estimatedFtp: d.estimatedFtp,
    weeklyHours: d.weeklyHours,
    weeklyDistance: d.weeklyDistance,
    consistencyScore: d.consistencyScore,
    fitnessScore: d.fitnessScore,
    totalDistanceMiles: d.totalDistanceMiles,
  };
}

// ════════════════════════════════════════════════════════════════
// LEVEL CARD
// ════════════════════════════════════════════════════════════════

function LevelCard({
  def,
  isCurrent,
  isCompleted,
}: {
  def: RiderLevelDef;
  isCurrent: boolean;
  isCompleted: boolean;
}) {
  return (
    <div
      className={`lvl-card ${isCurrent ? "lvl-card--current" : ""} ${isCompleted ? "lvl-card--done" : ""}`}
      style={{
        borderColor: isCurrent ? def.color + "66" : undefined,
      }}
    >
      {/* Level number badge */}
      <div className="lvl-card-header">
        <div
          className="lvl-num"
          style={{
            background: isCompleted || isCurrent ? def.color : "#1a1a1a",
            color: isCompleted || isCurrent ? "#000" : "#555",
          }}
        >
          {def.level}
        </div>
        <div className="lvl-card-title-wrap">
          <h3
            className="lvl-card-name"
            style={{ color: isCurrent ? def.color : isCompleted ? "#ccc" : "#888" }}
          >
            {def.name}
          </h3>
          <p className="lvl-card-tag">{def.tag}</p>
        </div>
        {isCurrent && (
          <span className="lvl-you-badge" style={{ borderColor: def.color + "44", color: def.color }}>
            YOU
          </span>
        )}
        {isCompleted && !isCurrent && (
          <span className="lvl-done-badge">✓</span>
        )}
      </div>

      {/* Description */}
      <p className="lvl-card-desc">{def.description}</p>

      {/* Requirements */}
      <div className="lvl-card-reqs">
        <p className="lvl-card-reqs-title">Requirements</p>
        <div className="lvl-card-reqs-grid">
          <ReqPill label="XP" value={`${def.min}`} />
          {def.ftpTarget > 0 && <ReqPill label="FTP" value={`${def.ftpTarget}w`} />}
          {def.weeklyHrsTarget > 0 && <ReqPill label="Weekly" value={`${def.weeklyHrsTarget}h`} />}
          {def.consistencyTarget > 0 && <ReqPill label="Consistency" value={`${def.consistencyTarget}%`} />}
          {def.ctlTarget > 0 && <ReqPill label="CTL" value={`${def.ctlTarget}`} />}
          {def.totalMilesTarget > 0 && (
            <ReqPill label="Total Miles" value={`${def.totalMilesTarget.toLocaleString()}`} />
          )}
        </div>
      </div>
    </div>
  );
}

function ReqPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="lvl-req-pill">
      <span className="lvl-req-pill-label">{label}</span>
      <span className="lvl-req-pill-value">{value}</span>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// XP BREAKDOWN
// ════════════════════════════════════════════════════════════════

function XpBreakdown() {
  return (
    <div className="lvl-xp-info">
      <h2 className="lvl-section-title">How you earn XP</h2>
      <p className="lvl-xp-desc">
        Your rider XP is a composite score based on five key dimensions of your training.
        Each dimension contributes a portion of your total XP, up to a maximum of 1,000.
      </p>
      <div className="lvl-xp-grid">
        <XpDimension
          label="Estimated FTP"
          max={250}
          desc="Your functional threshold power, scaled against 430w. The strongest predictor of cycling fitness."
          color="#6ee6ff"
        />
        <XpDimension
          label="Weekly Volume"
          max={200}
          desc="How many hours per week you ride, scaled against 20h/week — pro-level volume."
          color="#4ade80"
        />
        <XpDimension
          label="Consistency"
          max={150}
          desc="How regularly you show up. Based on your 8-week ride frequency score."
          color="#f0a050"
        />
        <XpDimension
          label="Fitness (CTL)"
          max={200}
          desc="Your chronic training load — how fit you are right now, scaled against CTL of 140."
          color="#ff6b6b"
        />
        <XpDimension
          label="Total Distance"
          max={200}
          desc="Your all-time mileage, scaled against 50,000 miles — a lifetime of riding."
          color="#c060ff"
        />
      </div>
    </div>
  );
}

function XpDimension({
  label,
  max,
  desc,
  color,
}: {
  label: string;
  max: number;
  desc: string;
  color: string;
}) {
  return (
    <div className="lvl-xp-dim">
      <div className="lvl-xp-dim-header">
        <span className="lvl-xp-dim-label" style={{ color }}>{label}</span>
        <span className="lvl-xp-dim-max">up to {max} XP</span>
      </div>
      <p className="lvl-xp-dim-desc">{desc}</p>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// MAIN LEVELS PAGE
// ════════════════════════════════════════════════════════════════

export default function LevelsPage() {
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    function tryLoad() {
      if (!(window as any).__cadivUser) return false;
      fetch("/api/insights", { credentials: "include" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => setData(d))
        .catch(console.error)
        .finally(() => setLoading(false));
      return true;
    }

    if (tryLoad()) return;
    const obs = new MutationObserver(() => {
      if (tryLoad()) obs.disconnect();
    });
    obs.observe(document.body, { childList: true, subtree: true, attributes: true });
    return () => obs.disconnect();
  }, []);

  const inp = data ? toXpInput(data) : null;
  const xp = inp ? computeRiderXp(inp) : 0;
  const currentLevel = getRiderLevel(xp);
  const nextLevel = getNextLevel(xp);

  if (loading) {
    return (
      <div className="lvl-loading">
        <div className="lvl-spinner" />
      </div>
    );
  }

  return (
    <div className="lvl-page cadiv-fade-up">
      {/* Header */}
      <div className="ride-hero pass-photo">
        <div>
          <span className="eyebrow">Training</span><h1>Rider <em>levels.</em></h1>
          <p className="lvl-page-sub">
            {LEVELS.length} levels from beginner to grand tour champion
          </p>
        </div>
        <a href="/app/training" className="hero-shortcut">← Training</a>
      </div>

      {/* Your status */}
      {data && (
        <div className="lvl-your-status">
          <div className="lvl-your-status-left">
            <div
              className="lvl-your-num"
              style={{ background: currentLevel.color, color: "#000" }}
            >
              {currentLevel.level}
            </div>
            <div>
              <p className="lvl-your-name" style={{ color: currentLevel.color }}>
                {currentLevel.name}
              </p>
              <p className="lvl-your-xp">{xp} / {nextLevel ? nextLevel.min : "MAX"} XP</p>
            </div>
          </div>
          {nextLevel && (
            <div className="lvl-your-status-right">
              <p className="lvl-your-next-label">Next level</p>
              <p className="lvl-your-next-name" style={{ color: nextLevel.color }}>
                {nextLevel.name}
              </p>
              <p className="lvl-your-next-xp">{nextLevel.min - xp} XP to go</p>
            </div>
          )}
        </div>
      )}

      {/* XP Breakdown */}
      <XpBreakdown />

      {/* All levels */}
      <h2 className="lvl-section-title" style={{ marginTop: "2rem" }}>All Levels</h2>
      <div className="lvl-grid">
        {LEVELS.map((def) => (
          <LevelCard
            key={def.level}
            def={def}
            isCurrent={data ? currentLevel.level === def.level : false}
            isCompleted={data ? xp >= def.min : false}
          />
        ))}
      </div>
    </div>
  );
}
