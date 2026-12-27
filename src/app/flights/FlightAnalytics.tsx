"use client";

import { useState, type ReactNode } from "react";
import { Modal } from "antd";
import {
  ActivityGrid,
  ChartHead,
  DistributionRing,
  EChart,
  distribution,
  getCountSeries,
  getRankOption,
  trend,
} from "@/src/frontend/components/DashboardCharts";
import { palette } from "@/src/frontend/utils/chartTheme";
import { elapsedMinutes, airportName, type Flight } from "./flights";

const hours = {
  labels: ["0–4时", "4–8时", "8–12时", "12–16时", "16–20时", "20–24时"],
  index: (f: Flight) => Math.floor(Number(f.departure.slice(0, 2)) / 4),
};
const week = {
  labels: Array.from("一二三四五六日", (d) => "周" + d),
  index: (f: Flight) => (new Date(f.date).getUTCDay() + 6) % 7,
};
const buckets = [
  { ...hours, title: "起飞时段", color: palette.blue },
  { ...week, title: "出发星期分布", color: palette.teal },
  {
    title: "单程用时（分钟）",
    color: palette.violet,
    labels: ["<90", "90–119", "120–149", "150–179", "180–209", "≥210"],
    index: (f: Flight) => [90, 120, 150, 180, 210].filter((n) => elapsedMinutes(f) >= n).length,
  },
];

const rankings = [
  { title: "出发机场", key: (f: Flight) => airportName(f.from), color: palette.blue },
  { title: "到达机场", key: (f: Flight) => airportName(f.to), color: palette.violet },
  {
    title: "常飞航线",
    key: (f: Flight) => [airportName(f.from), airportName(f.to)].sort().join(" ↔ "),
    color: palette.teal,
  },
];

export default function FlightAnalytics({
  rows,
  year,
  children,
}: {
  rows: Flight[];
  year: string;
  children: ReactNode;
}) {
  const [monthly, setMonthly] = useState(false);
  const [detail, setDetail] = useState<{ title: string; flights: Flight[] } | null>(null);
  const byMonth = monthly || !!year;
  const years = rows.map((f) => Number(f.date.slice(0, 4)));
  const first = Math.min(...years);
  const periods = byMonth
    ? Array.from({ length: 12 }, (_, i) => i + 1 + "月")
    : Array.from({ length: Math.max(...years) - first + 1 }, (_, i) => String(first + i));
  const groups = periods.map((p) =>
    rows.filter((f) => (byMonth ? Number(f.date.slice(5, 7)) === parseInt(p) : f.date.startsWith(p))),
  );
  const airlines = getCountSeries(rows, (f) => f.airline);
  function open(title: string, flights: Flight[]) {
    if (flights?.length) setDetail({ title, flights });
  }
  return (
    <div className="dashboard-grid flight-analytics">
      <div className="dashboard-wide rail-feature">
        <section className="panel">
          <div className="chart-head">
            <h3>飞行次数与用时</h3>
            {year ? (
              <span>{year} 年 · 按月</span>
            ) : (
              <div className="rail-switch">
                {["年度", "月份"].map((name, i) => (
                  <button key={name} aria-pressed={monthly === !!i} onClick={() => setMonthly(!!i)}>
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <EChart
            option={trend(
              periods,
              groups.map((g) => g.length),
              groups.map((g) => g.reduce((sum, f) => sum + elapsedMinutes(f), 0)),
              "起降间隔合计（分钟）",
              "飞行次数",
            )}
            onChartClick={(p) => open(String(p.name) + " 航班", groups[Number(p.dataIndex)])}
          />
          <p className="flight-note">
            {byMonth && !year ? "按历年同月汇总。" : ""}用时按起降时间差计算，可能与航旅纵横的累计飞行时长不同。
          </p>
        </section>
        <section className="panel">
          <ChartHead title="航空公司占比" desc={airlines.length + " 家航司"} />
          <DistributionRing
            points={airlines}
            onSelect={(name) =>
              open(
                name,
                rows.filter((f) => f.airline === name),
              )
            }
          />
        </section>
      </div>
      {children}
      <div className="dashboard-wide rail-patterns">
        {buckets.map(({ title, labels, index, color }) => {
          const bins = labels.map((_, i) => rows.filter((f) => index(f) === i));
          return (
            <section key={title} className="panel">
              <ChartHead title={title} desc="航班数 · 次" />
              <EChart
                option={distribution(
                  labels,
                  bins.map((g) => g.length),
                  color,
                )}
                onChartClick={(p) => open(title + " · " + p.name, bins[Number(p.dataIndex)])}
              />
            </section>
          );
        })}
      </div>
      <ActivityGrid hours={hours} week={week} title="起飞热力图" records={rows} open={open} />
      <div className="dashboard-wide rail-patterns flight-ranks">
        {rankings.map(({ title, key, color }) => {
          const points = getCountSeries(rows, key).slice(0, 10);
          const route = title === "常飞航线";
          return (
            <section key={title} className="panel">
              <ChartHead title={title} desc={route ? "往返合并 · Top 10" : "按次数 · Top 10"} />
              <EChart
                option={getRankOption(points, color, route ? 164 : 102)}
                onChartClick={(p) =>
                  open(
                    String(p.name),
                    rows.filter((f) => key(f) === p.name),
                  )
                }
              />
            </section>
          );
        })}
      </div>
      <Modal
        open={!!detail}
        title={detail?.title + "（" + detail?.flights.length + " 趟）"}
        footer={null}
        onCancel={() => setDetail(null)}
        width={620}
      >
        <div className="detail-list">
          {detail?.flights.map((f) => (
            <article className="record" key={f.date + f.number}>
              <div>
                <strong>
                  {f.from} → {f.to}
                </strong>
                <div className="meta">
                  {f.date} · {f.airline} {f.number}
                </div>
                <div className="meta">
                  {f.departure} — {f.arrival}
                  {f.arrival < f.departure ? " 次日" : ""}
                </div>
              </div>
              <div className="price">{elapsedMinutes(f)} 分钟</div>
            </article>
          ))}
        </div>
      </Modal>
    </div>
  );
}
