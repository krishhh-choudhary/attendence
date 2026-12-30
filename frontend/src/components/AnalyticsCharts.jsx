import { useId, useState } from "react";
import { motion } from "framer-motion";
import AnimatedNumber from "./AnimatedNumber";

const WEEK_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BASELINE_PULSE = [84, 91, 88, 95, 89, 54, 42];
const BASELINE_ANALYTICS = [
  { day: "Mon", attendance: 84, verified: 78 },
  { day: "Tue", attendance: 91, verified: 86 },
  { day: "Wed", attendance: 88, verified: 84 },
  { day: "Thu", attendance: 95, verified: 92 },
  { day: "Fri", attendance: 89, verified: 85 },
  { day: "Sat", attendance: 54, verified: 50 },
  { day: "Sun", attendance: 42, verified: 38 },
];

export function RingGauge({ percent, label, sublabel, tone = "navy" }) {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const safePercent = Math.max(0, Math.min(100, percent));
  const strokeDashoffset = circumference * (1 - safePercent / 100);
  const rawId = useId();
  const gradientId = `ring-grad-${tone}-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <div className={`ring-gauge ${tone}`}>
      <div className="ring-svg-wrap">
        <svg viewBox="0 0 92 92" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={tone === "emerald" ? "#25865E" : "#142B3B"} />
              <stop offset="100%" stopColor={tone === "emerald" ? "#45B887" : "#D9A441"} />
            </linearGradient>
          </defs>
          <circle className="ring-track" cx="46" cy="46" r={radius} />
          <motion.circle
            className="ring-progress"
            cx="46"
            cy="46"
            r={radius}
            stroke={`url(#${gradientId})`}
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
        <span className="ring-percent"><AnimatedNumber value={safePercent} suffix="%" /></span>
      </div>
      <div className="ring-copy">
        <strong>{label}</strong>
        <span>{sublabel}</span>
      </div>
    </div>
  );
}

export function WeeklyPulseChart({ attendanceRecords = [], teamSize = 1, isAdmin = true }) {
  const [hoveredDay, setHoveredDay] = useState(null);

  const dayCounts = WEEK_LABELS.map((day, idx) => {
    const jsDay = idx === 6 ? 0 : idx + 1;
    const matched = attendanceRecords.filter((rec) => {
      if (!rec?.punchInTime) return false;
      const d = new Date(rec.punchInTime);
      return !Number.isNaN(d.getTime()) && d.getDay() === jsDay;
    });
    const verifiedCount = matched.filter((rec) => Boolean(rec.punchInPhoto)).length;
    const computedPct =
      matched.length > 0
        ? Math.min(100, Math.max(24, Math.round((matched.length / Math.max(1, teamSize)) * 100)))
        : BASELINE_PULSE[idx];

    return {
      day,
      value: matched.length > 0 ? computedPct : BASELINE_PULSE[idx],
      punches: matched.length,
      verifiedCount,
      isLive: matched.length > 0,
    };
  });

  const liveDaysCount = dayCounts.filter((d) => d.isLive).length;
  const avgValue = Math.round(dayCounts.reduce((acc, item) => acc + item.value, 0) / dayCounts.length);
  const peakDay = dayCounts.reduce((best, cur) => (cur.value > best.value ? cur : best), dayCounts[0]);

  return (
    <div className="pulse-chart-wrap">
      <div className="chart-shell">
        <div className="chart-gridlines" aria-hidden="true">
          <span>100%</span>
          <span>50%</span>
          <span>0%</span>
        </div>
        <div className="dashboard-chart" role="img" aria-label="Weekly workforce pulse chart">
          {dayCounts.map((bar, index) => {
            const isHovered = hoveredDay === bar.day;
            return (
              <div
                className={`chart-column ${isHovered ? "hovered" : ""} ${bar.isLive ? "live-day" : ""}`}
                key={bar.day}
                onMouseEnter={() => setHoveredDay(bar.day)}
                onMouseLeave={() => setHoveredDay(null)}
              >
                <div className="chart-bar-wrap" title={`${bar.day}: ${bar.value}%${bar.isLive ? ` (${bar.punches} punches)` : ""}`}>
                  <em className="bar-tooltip">
                    {bar.isLive ? `${bar.value}% · ${bar.punches}` : `${bar.value}%`}
                  </em>
                  <motion.i
                    initial={{ scaleY: 0, opacity: 0.4 }}
                    animate={{ scaleY: 1, opacity: 1 }}
                    transition={{
                      duration: 0.55,
                      delay: 0.05 * index,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ height: `${bar.value}%` }}
                  />
                </div>
                <span>{bar.day}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="chart-footer">
        <span>
          Peak activity: <strong>{peakDay.day} · {peakDay.value}%</strong>
        </span>
        <span>
          {liveDaysCount > 0
            ? `${liveDaysCount} live synced day(s) · Avg ${avgValue}%`
            : isAdmin
              ? `Workforce cadence benchmark · Avg ${avgValue}%`
              : `Weekly shift cadence · Avg ${avgValue}%`}
        </span>
      </div>
    </div>
  );
}

export function AttendanceAnalyticsChart({ attendanceRecords = [], teamSize = 1 }) {
  const [activeIndex, setActiveIndex] = useState(3);
  const rawId = useId();
  const areaGradId = `analytics-area-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const pointsData = BASELINE_ANALYTICS.map((base, idx) => {
    const jsDay = idx === 6 ? 0 : idx + 1;
    const matched = attendanceRecords.filter((rec) => {
      if (!rec?.punchInTime) return false;
      const d = new Date(rec.punchInTime);
      return !Number.isNaN(d.getTime()) && d.getDay() === jsDay;
    });
    if (matched.length === 0) return { ...base, punches: 0, isLive: false };

    const pct = Math.min(100, Math.max(28, Math.round((matched.length / Math.max(1, teamSize)) * 100)));
    const verified = Math.round(
      (matched.filter((rec) => Boolean(rec.punchInPhoto)).length / matched.length) * pct,
    );
    return {
      day: base.day,
      attendance: pct,
      verified,
      punches: matched.length,
      isLive: true,
    };
  });

  const width = 560;
  const height = 190;
  const padX = 28;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const toCoords = (vals) =>
    vals.map((val, i) => ({
      x: padX + (i / (vals.length - 1)) * plotW,
      y: padY + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH,
    }));

  const attPts = toCoords(pointsData.map((d) => d.attendance));
  const verPts = toCoords(pointsData.map((d) => d.verified));

  const buildPath = (pts) =>
    pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

  const attLine = buildPath(attPts);
  const attArea = `${attLine} L ${attPts[attPts.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${attPts[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;
  const verLine = buildPath(verPts);
  const focused = pointsData[activeIndex] ?? pointsData[0];

  return (
    <div className="analytics-chart-card">
      <div className="analytics-legend-bar">
        <div className="analytics-legend-items">
          <span>
            <i className="legend-dot navy" aria-hidden="true" />
            Attendance Rate
          </span>
          <span>
            <i className="legend-dot emerald" aria-hidden="true" />
            Camera Verified
          </span>
        </div>
        <div className="analytics-focus-pill">
          <strong>{focused.day}</strong>
          <span>{focused.attendance}% attendance · {focused.verified}% verified</span>
        </div>
      </div>

      <div className="analytics-svg-shell">
        <svg viewBox={`0 0 ${width} ${height}`} className="analytics-svg" role="img" aria-label="Attendance and camera verification analytics chart">
          <defs>
            <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D9A441" stopOpacity="0.34" />
              <stop offset="55%" stopColor="#142B3B" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#142B3B" stopOpacity="0" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((tick) => {
            const y = padY + tick * plotH;
            return (
              <line
                key={tick}
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="rgba(137, 148, 154, 0.25)"
                strokeDasharray="4 4"
              />
            );
          })}

          <motion.path
            d={attArea}
            fill={`url(#${areaGradId})`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.65 }}
          />
          <motion.path
            d={attLine}
            fill="none"
            stroke="#142B3B"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          />
          <motion.path
            d={verLine}
            fill="none"
            stroke="#25865E"
            strokeWidth="2.4"
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.95, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          />

          {attPts.map((pt, i) => {
            const isSelected = activeIndex === i;
            return (
              <g
                key={pointsData[i].day}
                className="analytics-node"
                onMouseEnter={() => setActiveIndex(i)}
                onClick={() => setActiveIndex(i)}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 6.5 : 4.5}
                  fill={isSelected ? "#D9A441" : "#FFFFFF"}
                  stroke="#142B3B"
                  strokeWidth="2.5"
                />
                <text
                  x={pt.x}
                  y={height - 3}
                  textAnchor="middle"
                  className={isSelected ? "analytics-xlabel active" : "analytics-xlabel"}
                >
                  {pointsData[i].day}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
