import React, { useState } from "react";

export type PbiTone = "sky" | "teal" | "indigo" | "amber" | "emerald";

export type PbiSeriesDef = {
  key: string;
  label: string;
  color: string;
};

export type PbiBucket = {
  label: string;
  values: Record<string, number>;
};

export type PbiSlice = {
  key: string;
  label: string;
  value: number;
  color: string;
};

export function Sparkline({
  values,
  color = "#0284c7",
}: {
  values: number[];
  color?: string;
}) {
  if (!values.length) return null;
  const max = Math.max(1, ...values);
  const w = 92;
  const h = 24;
  const pts = values.map((v, i) => {
    const x = values.length === 1 ? w / 2 : (i / (values.length - 1)) * (w - 4) + 2;
    const y = h - 3 - ((h - 6) * v) / max;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg
      className="pbi-spark"
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts.join(" ")}
      />
    </svg>
  );
}

export function KpiCard({
  title,
  value,
  subtitle,
  tone = "sky",
  spark,
  active = false,
  onSelect,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  tone?: PbiTone;
  spark?: number[];
  active?: boolean;
  onSelect?: () => void;
}) {
  const colors: Record<PbiTone, string> = {
    sky: "#0284c7",
    teal: "#0d9488",
    indigo: "#4f46e5",
    amber: "#d97706",
    emerald: "#16a34a",
  };
  const body = (
    <>
      <div className="pbi-kpi-top">
        <small>{title}</small>
        {spark && spark.some((v) => v > 0) && (
          <Sparkline values={spark} color={colors[tone]} />
        )}
      </div>
      <strong className="pbi-kpi-val">{value}</strong>
      {subtitle && <span className="pbi-kpi-sub">{subtitle}</span>}
    </>
  );
  if (onSelect) {
    return (
      <button
        type="button"
        aria-pressed={active}
        className={`card pbi-kpi pbi-tone-${tone} pbi-kpi-btn${active ? " active" : ""}`}
        onClick={onSelect}
      >
        {body}
      </button>
    );
  }
  return (
    <div className={`card pbi-kpi pbi-tone-${tone}`}>
      {body}
    </div>
  );
}

function formatTickLabel(label: string): string {
  const hourly = label.match(/^\d{1,2}\s+[A-Za-z]+\s+(\d{1,2}:\d{2})$/);
  if (hourly) return hourly[1];
  return label.length > 8 ? label.slice(0, 7) : label;
}

export function MultiSeriesChart({
  title,
  subtitle,
  series,
  buckets,
  activeKeys,
  onToggleKey,
  onClearFilter,
  defaultMode = "bar",
}: {
  title: string;
  subtitle?: string;
  series: PbiSeriesDef[];
  buckets: PbiBucket[];
  activeKeys?: string[];
  onToggleKey?: (key: string) => void;
  onClearFilter?: () => void;
  defaultMode?: "bar" | "line";
}) {
  const [mode, setMode] = useState<"bar" | "line" | "table">(defaultMode);
  const [localKeys, setLocalKeys] = useState<string[]>(() =>
    series.map((s) => s.key),
  );
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const visibleKeys = activeKeys && activeKeys.length ? activeKeys : localKeys;
  const activeSeries = series.filter((s) => visibleKeys.includes(s.key));
  const isFiltered = activeSeries.length < series.length;
  const toggleKey = (key: string) => {
    if (onToggleKey) {
      onToggleKey(key);
      return;
    }
    setLocalKeys((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((k) => k !== key)
          : prev
        : [...prev, key],
    );
  };
  const clearFilter = () => {
    if (onClearFilter) {
      onClearFilter();
    } else if (!onToggleKey) {
      setLocalKeys(series.map((s) => s.key));
    }
  };

  const shown = buckets;
  const totals = shown.map((b) =>
    activeSeries.reduce((sum, s) => sum + (b.values[s.key] || 0), 0),
  );
  const maxTotal = Math.max(1, ...totals);
  const activeIdx =
    selectedIdx !== null && selectedIdx < shown.length
      ? selectedIdx
      : shown.length
        ? shown.length - 1
        : null;
  const inspected = activeIdx !== null ? shown[activeIdx] : null;

  const w = 580;
  const h = 210;
  const padL = 34;
  const padR = 12;
  const padT = 14;
  const padB = 34;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const stepX = shown.length ? innerW / shown.length : innerW;
  const barW = Math.min(28, Math.max(8, stepX * 0.56));
  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const tickStep = Math.max(1, Math.ceil(shown.length / 8));
  const shouldShowTick = (i: number) => {
    if (shown.length <= 8 || i === shown.length - 1) return true;
    if (i % tickStep !== 0) return false;
    return shown.length - 1 - i >= Math.ceil(tickStep / 2);
  };

  return (
    <section className="card pbi-panel">
      <div className="pbi-panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="pbi-sub">{subtitle}</p>}
        </div>
        <div className="pbi-head-actions">
          {isFiltered && (
            <div className="pbi-filter-row">
              <span className="pbi-filter-badge">
                Filtered ({activeSeries.length}/{series.length})
              </span>
              {(onClearFilter || !onToggleKey) && (
                <button
                  type="button"
                  className="pbi-clear-btn"
                  onClick={clearFilter}
                >
                  Clear filter
                </button>
              )}
            </div>
          )}
          <div className="pbi-mode-switch" role="group" aria-label={`${title} view mode`}>
            {(
              [
                ["bar", "Columns"],
                ["line", "Trend"],
                ["table", "Table"],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                className={mode === id ? "active" : ""}
                aria-pressed={mode === id}
                onClick={() => setMode(id)}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pbi-legend" role="group" aria-label={`${title} series filter`}>
        {series.map((s) => {
          const isOn = visibleKeys.includes(s.key);
          const sumVal = shown.reduce((a, b) => a + (b.values[s.key] || 0), 0);
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={isOn}
              className={"pbi-legend-chip" + (isOn ? " on" : "")}
              onClick={() => toggleKey(s.key)}
            >
              <span
                className="pbi-dot"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              <span>{s.label}</span>
              <b>{sumVal}</b>
            </button>
          );
        })}
      </div>

      {!shown.length ? (
        <p className="muted">No interval records available yet.</p>
      ) : mode === "table" ? (
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th scope="col">Interval</th>
                {activeSeries.map((s) => (
                  <th scope="col" key={s.key}>
                    {s.label}
                  </th>
                ))}
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((b) => (
                <tr key={b.label}>
                  <th scope="row">{b.label}</th>
                  {activeSeries.map((s) => (
                    <td key={s.key}>{b.values[s.key] || 0}</td>
                  ))}
                  <td>
                    {activeSeries.reduce((a, s) => a + (b.values[s.key] || 0), 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="pbi-chart-wrap" role="group" aria-label={`${title} chart`}>
            <svg
              className="pbi-svg"
              viewBox={`0 0 ${w} ${h}`}
              aria-label={`${title} chart`}
            >
              {gridTicks.map((t) => {
                const y = padT + innerH * (1 - t);
                const val = Math.round(maxTotal * t);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={w - padR}
                      y2={y}
                      className="pbi-gridline"
                    />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="pbi-axis-text"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {mode === "bar" &&
                shown.map((b, i) => {
                  const cx = padL + i * stepX + stepX / 2;
                  const x = cx - barW / 2;
                  let yTop = padT + innerH;
                  const isActive = activeIdx === i;
                  return (
                    <g
                      key={b.label}
                      className="pbi-bar-group"
                      tabIndex={0}
                      role="button"
                      aria-label={`${b.label}: ${totals[i]} total`}
                      onMouseEnter={() => setSelectedIdx(i)}
                      onFocus={() => setSelectedIdx(i)}
                      onClick={() => setSelectedIdx(i)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedIdx(i);
                        }
                      }}
                    >
                      <rect
                        x={padL + i * stepX + 1}
                        y={padT}
                        width={Math.max(4, stepX - 2)}
                        height={innerH}
                        className={isActive ? "pbi-hover-col" : "pbi-hit-col"}
                        rx="4"
                      />
                      {activeSeries.map((s) => {
                        const val = b.values[s.key] || 0;
                        if (!val) return null;
                        const segH = Math.max(2, (val / maxTotal) * innerH);
                        yTop -= segH;
                        return (
                          <rect
                            key={s.key}
                            x={x}
                            y={yTop}
                            width={barW}
                            height={segH}
                            rx="2"
                            fill={s.color}
                          />
                        );
                      })}
                      {shouldShowTick(i) && (
                        <text
                          x={cx}
                          y={h - 10}
                          textAnchor="middle"
                          className="pbi-axis-text"
                        >
                          {formatTickLabel(b.label)}
                        </text>
                      )}
                    </g>
                  );
                })}

              {mode === "line" && (
                <>
                  {activeSeries.map((s) => {
                    const pts = shown.map((b, i) => {
                      const cx = padL + i * stepX + stepX / 2;
                      const val = b.values[s.key] || 0;
                      const cy = padT + innerH - (val / maxTotal) * innerH;
                      return { cx, cy, val };
                    });
                    const d = pts
                      .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.cx.toFixed(1)},${p.cy.toFixed(1)}`)
                      .join(" ");
                    const area =
                      pts.length > 1
                        ? `${d} L${pts[pts.length - 1].cx.toFixed(1)},${(padT + innerH).toFixed(1)} L${pts[0].cx.toFixed(1)},${(padT + innerH).toFixed(1)} Z`
                        : "";
                    return (
                      <g key={s.key}>
                        {area && (
                          <path d={area} fill={s.color} opacity="0.1" />
                        )}
                        <path
                          d={d}
                          fill="none"
                          stroke={s.color}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {pts.map((p, idx) => (
                          <circle
                            key={idx}
                            cx={p.cx}
                            cy={p.cy}
                            r={activeIdx === idx ? 5 : 3.2}
                            fill={s.color}
                            className="pbi-node"
                            tabIndex={0}
                            role="button"
                            aria-label={`${shown[idx].label}, ${s.label}: ${p.val} (total ${totals[idx]})`}
                            onMouseEnter={() => setSelectedIdx(idx)}
                            onFocus={() => setSelectedIdx(idx)}
                            onClick={() => setSelectedIdx(idx)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedIdx(idx);
                              }
                            }}
                          />
                        ))}
                      </g>
                    );
                  })}
                  {shown.map((b, i) =>
                    shouldShowTick(i) ? (
                      <text
                        key={b.label}
                        x={padL + i * stepX + stepX / 2}
                        y={h - 10}
                        textAnchor="middle"
                        className="pbi-axis-text"
                      >
                        {formatTickLabel(b.label)}
                      </text>
                    ) : null,
                  )}
                </>
              )}
            </svg>
          </div>

          {inspected && (
            <div className="pbi-inspector" role="status">
              <strong>{inspected.label}</strong>
              <div className="pbi-inspector-vals">
                {activeSeries.map((s) => (
                  <span key={s.key}>
                    <i style={{ backgroundColor: s.color }} aria-hidden="true" />
                    {s.label}: <b>{inspected.values[s.key] || 0}</b>
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function DonutBreakdown({
  title,
  subtitle,
  slices,
  centerLabel,
  centerValue,
  selectedKey,
  onSelectSlice,
}: {
  title: string;
  subtitle?: string;
  slices: PbiSlice[];
  centerLabel: string;
  centerValue: string | number;
  selectedKey?: string | null;
  onSelectSlice?: (key: string) => void;
}) {
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const radius = 44;
  const circ = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <section className="card pbi-panel">
      <div className="pbi-panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="pbi-sub">{subtitle}</p>}
        </div>
        {selectedKey && (
          <div className="pbi-filter-row">
            <span className="pbi-filter-badge">Filtered</span>
            {onSelectSlice && (
              <button
                type="button"
                className="pbi-clear-btn"
                onClick={() => onSelectSlice(selectedKey)}
              >
                Clear filter
              </button>
            )}
          </div>
        )}
      </div>

      <div className="pbi-donut-layout" role="group" aria-label={title}>
        <svg viewBox="0 0 120 120" className="pbi-donut-svg" aria-label={title}>
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            className="pbi-donut-bg"
            strokeWidth="15"
          />
          {total > 0 &&
            slices.map((s) => {
              const frac = Math.max(0, s.value) / total;
              const len = frac * circ;
              const dashOffset = -offset;
              offset += len;
              if (len <= 0) return null;
              const muted = selectedKey && selectedKey !== s.key;
              return (
                <circle
                  key={s.key}
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={selectedKey === s.key ? "18" : "15"}
                  strokeDasharray={`${len.toFixed(2)} ${circ.toFixed(2)}`}
                  strokeDashoffset={dashOffset.toFixed(2)}
                  transform="rotate(-90 60 60)"
                  opacity={muted ? 0.35 : 1}
                  style={{ cursor: onSelectSlice ? "pointer" : "default" }}
                  onClick={() => onSelectSlice?.(s.key)}
                />
              );
            })}
          <text x="60" y="57" textAnchor="middle" className="pbi-donut-val">
            {centerValue}
          </text>
          <text x="60" y="72" textAnchor="middle" className="pbi-donut-lbl">
            {centerLabel}
          </text>
        </svg>

        <div className="pbi-donut-legend">
          {slices.map((s) => {
            const pct = total ? Math.round((s.value * 100) / total) : 0;
            const active = selectedKey === s.key;
            return (
              <div
                key={s.key}
                className={"pbi-slice-row" + (active ? " active" : "")}
              >
                <span className="pbi-slice-name">
                  <i style={{ backgroundColor: s.color }} aria-hidden="true" />
                  {onSelectSlice ? (
                    <button
                      type="button"
                      className="pbi-link-btn"
                      aria-pressed={active}
                      onClick={() => onSelectSlice(s.key)}
                    >
                      {s.label}
                    </button>
                  ) : (
                    <span>{s.label}</span>
                  )}
                </span>
                <b>
                  {s.value} <small>({pct}%)</small>
                </b>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function HorizontalBars({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle?: string;
  items: Array<{ label: string; value: number; display: string; color?: string }>;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <section className="card pbi-panel">
      <div className="pbi-panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="pbi-sub">{subtitle}</p>}
        </div>
      </div>
      {!items.length ? (
        <p className="muted">No measurements recorded yet.</p>
      ) : (
        <div className="pbi-hbars">
          {items.map((item, idx) => (
            <div key={`${item.label}-${idx}`} className="pbi-hbar-row">
              <div className="pbi-hbar-head">
                <span>{item.label}</span>
                <b>{item.display}</b>
              </div>
              <div className="pbi-hbar-track">
                <div
                  className="pbi-hbar-fill"
                  style={{
                    width: `${Math.min(100, Math.round((item.value / max) * 100))}%`,
                    backgroundColor: item.color || "#0284c7",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
