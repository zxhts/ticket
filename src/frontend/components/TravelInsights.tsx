"use client";
import React, { useState } from "react";
import * as echarts from "echarts/core";
import { SankeyChart } from "echarts/charts";
import { ChartHead, EChart, getCountSeries, type ChartPoint } from "./DashboardCharts";
import { chartTooltip, chartColors, palette } from "../utils/chartTheme";

echarts.use([SankeyChart]);
type Open<T> = (title: string, rows: T[]) => void;
type Data<T> = { rows: T[]; open: Open<T> };
const tooltip = { ...chartTooltip, renderMode: "richText" };
const polar = (i: number, n: number, r: number) =>
  [Math.sin((i * 2 * Math.PI) / n) * r, -Math.cos((i * 2 * Math.PI) / n) * r].map((v) => Math.round(v * 1000) / 1000);

export function WeekRadar<T>({ labels, groups, open }: { labels: string[]; groups: T[][]; open: Open<T> }) {
  const max = Math.max(1, ...groups.map((g) => g.length));
  const polygon = (size: (i: number) => number) => labels.map((_, i) => polar(i, 7, size(i)).join(",")).join(" ");
  return (
    <svg className="week-radar" viewBox="-153 -112 306 224">
      {[17, 34, 51, 68].map((r) => (
        <polygon key={r} points={polygon(() => r)} fill="none" stroke="#2e4965" />
      ))}
      {labels.map((l, i) => {
        const [x, y] = polar(i, 7, 68);
        return <path key={l} d={"M0 0L" + x + " " + y} stroke="#2e4965" />;
      })}
      <polygon
        points={polygon((i) => (68 * groups[i].length) / max)}
        fill="#38c6bd40"
        stroke="#45dfcf"
        strokeWidth="2"
      />
      {labels.map((l, i) => {
        const [x, y] = polar(i, 7, (68 * groups[i].length) / max);
        const [tx, ty] = polar(i, 7, 90);
        const a = polar(i - 0.5, 7, 130),
          b = polar(i + 0.5, 7, 130);
        const show = () => open(l + "出行", groups[i]);
        return (
          <g
            key={l}
            role="button"
            tabIndex={groups[i].length ? 0 : -1}
            aria-label={l + " " + groups[i].length + " 次"}
            onClick={show}
            onKeyDown={(e) => {
              if (e.key === "Enter") show();
            }}
          >
            <path d={"M0 0L" + a + "L" + b + "Z"} fill="transparent" />
            {groups[i].length > 0 && <circle cx={x} cy={y} r="4" fill="#8affef" stroke="#0a2539" />}
            <text x={tx} y={ty + 4} textAnchor="middle" fill="#c5d9f5" fontSize="13">
              {l} <tspan fill="#5fe1d2">{groups[i].length}</tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Stations({ points, select }: { points: ChartPoint[]; select: (name: string) => void }) {
  // Reserve a cell per station so even equal counts have distinct hit targets.
  return (
    <div className="station-cloud" data-count={Math.min(points.length, 5)}>
      {points.map(({ label, value }, i) => (
        <button
          key={label}
          onClick={() => select(label)}
          style={
            {
              "--bubble": chartColors[i % chartColors.length],
              "--diameter": 48 + 52 * Math.sqrt(value / points[0].value) + "%",
            } as React.CSSProperties
          }
        >
          <span>{label}</span>
          <b>{value} 次</b>
        </button>
      ))}
    </div>
  );
}

export function Flows<T extends { from: string; to: string }>({
  rows,
  open,
  normalize = (name) => name,
  title = "高频线路",
}: Data<T> & { normalize?: (name: string) => string; title?: string }) {
  const route = (r: T) => normalize(r.from) + " → " + normalize(r.to);
  const links = getCountSeries(rows, route)
    .slice(0, 10)
    .map(({ label, value }) => {
      const [from, to] = label.split(" → ");
      return { source: "出发：" + from, target: "到达：" + to, value, name: label };
    });
  // Keep matching station names on separate sides, including return journeys.
  const nodes = Array.from(new Set(links.flatMap((l) => [l.source, l.target]))).map((name) => ({ name }));
  const listed = rows.filter((r) => links.some((l) => l.name === route(r)));
  return (
    <section className="panel dashboard-wide rail-flow" data-jump={title}>
      <ChartHead title={title} desc="出发 → 到达 · 单向 Top 10" />
      <EChart
        option={{
          tooltip: { ...tooltip, formatter: (p: { name: string; value: number }) => p.name + " · " + p.value + " 次" },
          series: [
            {
              type: "sankey",
              left: 8,
              right: 8,
              top: 12,
              bottom: 12,
              nodeWidth: 9,
              nodeGap: 16,
              draggable: false,
              layoutIterations: 32,
              data: nodes,
              links,
              emphasis: { focus: "adjacency" },
              lineStyle: { color: "gradient", opacity: 0.42, curveness: 0.52 },
              label: {
                color: "#eff7ff",
                textBorderWidth: 0,
                backgroundColor: "#102039ed",
                padding: [4, 6],
                borderRadius: 4,
                formatter: (p: { name: string; value: number }) => p.name.slice(3) + " " + p.value,
              },
              levels: [
                { depth: 0, itemStyle: { color: "#61afff" }, label: { position: "right" } },
                { depth: 1, itemStyle: { color: "#35d9c8" }, label: { position: "left" } },
              ],
            },
          ],
        }}
        onChartClick={(p) => {
          if (p.dataType === "edge") {
            const link = links[Number(p.dataIndex)];
            if (link)
              open(
                link.name,
                listed.filter((r) => route(r) === link.name),
              );
          } else if (p.name) {
            const name = p.name;
            open(
              title + " · " + name,
              listed.filter((r) => normalize(name.startsWith("出发") ? r.from : r.to) === name.slice(3)),
            );
          }
        }}
      />
    </section>
  );
}

export function Calendar<T extends { date: string }>({
  rows,
  open,
  title = "年度出行日历",
}: Data<T> & { title?: string }) {
  const years = Array.from(new Set(rows.map((r) => r.date.slice(0, 4))));
  const [choice, setChoice] = useState("");
  const year = years.includes(choice) ? choice : years[0];
  const days = new Map<string, T[]>();
  for (const r of rows)
    if (r.date.startsWith(year)) {
      const key = r.date.slice(0, 10);
      if (!days.has(key)) days.set(key, []);
      days.get(key)!.push(r);
    }
  const first = Date.UTC(+year, 0, 1),
    end = Date.UTC(+year + 1, 0, 1);
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  const count = (end - first) / 86400000;
  const weeks = Math.ceil((count + offset) / 7);
  return (
    <section className="panel rail-calendar dashboard-wide">
      <div className="chart-head">
        <h3>{title}</h3>
        <span>
          {days.size} 个出行日　
          {years.length === 1 ? (
            year + " 年"
          ) : (
            <select value={year} aria-label="日历年份" onChange={(e) => setChoice(e.target.value)}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y} 年
                </option>
              ))}
            </select>
          )}
        </span>
      </div>
      <div className="calendar-scroll">
        <div className="calendar-cells" style={{ gridTemplateColumns: "34px repeat(" + weeks + ", 1fr)" }}>
          {["周一", "周三", "周五", "周日"].map((name, i) => (
            <span key={name} style={{ gridColumn: 1, gridRow: 2 + i * 2 }}>
              {name}
            </span>
          ))}
          {Array.from({ length: count }, (_, i) => {
            const date = new Date(first + i * 86400000).toISOString().slice(0, 10);
            const group = days.get(date);
            const col = 2 + Math.floor((i + offset) / 7);
            const style = { gridColumn: col, gridRow: 2 + ((i + offset) % 7) };
            return (
              <React.Fragment key={date}>
                {date.endsWith("-01") && (
                  <span style={{ gridColumn: col, gridRow: 1 }}>{Number(date.slice(5, 7))}月</span>
                )}
                {group ? (
                  <button
                    aria-label={date + " " + group.length + " 趟"}
                    title={date + " · " + group.length + " 趟"}
                    style={{ ...style, background: ["#27599a", "#3b92dc", "#42ddd1"][Math.min(2, group.length - 1)] }}
                    onClick={() => open(date, group)}
                  />
                ) : (
                  <i style={style} />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
      <p>按出发日统计 · 深蓝 1 趟，亮蓝 2 趟，青色 3 趟及以上</p>
    </section>
  );
}

export function Clock<T extends { date: string }>({
  rows,
  open,
  departure = (r) => r.date.slice(11, 16),
  title = "出发时钟",
}: Data<T> & { departure?: (r: T) => string; title?: string }) {
  const hours = Array.from({ length: 24 }, (_, i) => rows.filter((r) => Number(departure(r).slice(0, 2)) === i));
  const max = Math.max(...hours.map((g) => g.length));
  return (
    <section className="panel">
      <ChartHead title={title} desc="24 小时 · 按出发时间" />
      <svg className="rail-clock" viewBox="-150 -142 300 284">
        {[60, 85, 110].map((r) => (
          <circle key={r} r={r} fill="none" stroke="#243e5e" />
        ))}
        {hours.map((group, i) => {
          const [x, y] = polar(i, 24, 50),
            [dx, dy] = polar(i, 24, 55 + (55 * group.length) / max),
            [tx, ty] = polar(i, 24, 126);
          const label = String(i).padStart(2, "0") + " 时 · " + group.length + " 趟";
          const show = () => open(title + " · " + String(i).padStart(2, "0") + " 时", group);
          return (
            <g
              key={i}
              role="button"
              aria-label={label}
              tabIndex={group.length ? 0 : -1}
              onClick={show}
              onKeyDown={(e) => {
                if (e.key === "Enter") show();
              }}
            >
              <title>{label}</title>
              <path
                d={"M" + x + " " + y + "L" + dx + " " + dy}
                stroke={group.length ? (i < 6 || i >= 18 ? palette.violet : palette.blue) : "#34506d"}
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path d={"M" + x + " " + y + "L" + tx + " " + ty} stroke="transparent" strokeWidth="16" />
              <text x={tx} y={ty + 4} textAnchor="middle" fill="#b6cce6" fontSize="12">
                {String(i).padStart(2, "0")}
              </text>
            </g>
          );
        })}
        <text textAnchor="middle" fill="#9db4d2" y="-6" fontSize="12">
          高峰时段
        </text>
        <text textAnchor="middle" fill="#7bcaff" y="17" fontSize="18">
          {hours.findIndex((g) => g.length === max)} 时
        </text>
      </svg>
    </section>
  );
}
