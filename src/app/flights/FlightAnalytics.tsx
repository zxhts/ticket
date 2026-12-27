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
  getTopFareOption,
  trend,
} from "@/src/frontend/components/DashboardCharts";
import { palette } from "@/src/frontend/utils/chartTheme";
import { flightFare, elapsedMinutes, airportName, type Flight } from "./flights";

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

function hasFare(f: Flight): f is Flight & { fare: number } {
  return f.fare !== undefined;
}

function sumFare(rows: (Flight & { fare: number })[]) {
  return rows.reduce((sum, f) => sum + Math.round(f.fare * 100), 0) / 100;
}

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
  const priced = rows.filter(hasFare).sort((a, b) => a.fare - b.fare);
  const total = sumFare(priced);
  const cabinRows = rows.filter((f) => f.cabin);
  const cabinPoints = getCountSeries(cabinRows, (f) => f.cabin!);
  const costs = groups.map((g) => g.filter(hasFare));
  const limits = [500, 1000, 1500, 2000, 3000];
  const bins = [...limits, Infinity].map((upper, i) =>
    priced.filter((f) => f.fare >= (limits[i - 1] ?? 0) && f.fare < upper),
  );
  const low = priced[0]?.fare,
    high = priced.at(-1)?.fare;
  function open(title: string, flights: Flight[]) {
    if (flights?.length) setDetail({ title, flights });
  }
  return (
    <div className="dashboard-grid flight-analytics">
      <div className="dashboard-wide rail-metrics fare-metrics">
        {[
          { title: "累计支出", value: total, note: priced.length + " / " + rows.length + " 趟已填票价", items: priced },
          { title: "平均票价", value: total / (priced.length || 1), note: "仅统计已填票价", items: priced },
          { title: "最高票价", value: high, note: priced.at(-1)?.number, items: priced.filter((f) => f.fare === high) },
          { title: "最低票价", value: low, note: priced[0]?.number, items: priced.filter((f) => f.fare === low) },
        ].map(({ title, value, note, items }) => (
          <button
            type="button"
            key={title}
            className="rail-metric"
            disabled={!priced.length}
            onClick={() => open(title, items)}
          >
            <span>{title}</span>
            <strong>{priced.length ? flightFare(value) : "—"}</strong>
            <small>{note || "待补充票价"}</small>
          </button>
        ))}
      </div>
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
      <div className="dashboard-wide rail-feature">
        <section className="panel">
          <ChartHead title="机票支出趋势" desc={byMonth ? "按月 · 已填票价" : "按年 · 已填票价"} />
          {priced.length ? (
            <EChart
              option={trend(
                periods,
                costs.map((g) => g.length),
                costs.map((group) => (group.length ? sumFare(group) : null)),
                "票价支出（元）",
                "已填票价航班数",
              )}
              onChartClick={(p) => open(p.name + " · 机票支出", costs[Number(p.dataIndex)])}
            />
          ) : (
            <p className="air-empty">在飞行行程中补充票价后，可查看支出趋势、票价分布和排名。</p>
          )}
        </section>
        <section className="panel">
          <ChartHead title="舱位分布" desc={cabinRows.length + " / " + rows.length + " 趟已填舱位"} />
          {cabinRows.length ? (
            <DistributionRing
              points={cabinPoints}
              onSelect={(name) =>
                open(
                  name,
                  cabinRows.filter((f) => f.cabin === name),
                )
              }
            />
          ) : (
            <p className="air-empty">在飞行行程中补充舱位后，可查看各舱位占比。</p>
          )}
        </section>
      </div>
      {!!priced.length && (
        <div className="dashboard-wide rail-patterns flight-ranks">
          <section className="panel">
            <ChartHead title="票价分布（整元）" desc="已填票价 · 次" />
            <EChart
              option={distribution(
                ["<500", "500–999", "1000–1499", "1500–1999", "2000–2999", "≥3000"],
                bins.map((g) => g.length),
                palette.violet,
              )}
              onChartClick={(p) => open("票价分布 · " + p.name, bins[Number(p.dataIndex)])}
            />
          </section>
          {[
            { title: "单次最贵票价", list: priced.slice(-10) },
            { title: "单次最低票价", list: priced.slice(0, 10).reverse() },
          ].map(({ title, list }) => (
            <section className="panel" key={title}>
              <ChartHead title={title} desc="Top 10" />
              <EChart
                compact
                option={getTopFareOption(
                  list.map((f) => ({ ...f, train: f.number })),
                  flightFare,
                )}
                onChartClick={(p) => open(title, [list[Number(p.dataIndex)]])}
              />
            </section>
          ))}
        </div>
      )}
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
              <div className="price">
                {flightFare(f.fare)}
                <div className="meta">
                  {f.cabin || "舱位未填"} · {f.seat || "座位未填"}
                </div>
                <div className="meta">{elapsedMinutes(f)} 分钟</div>
              </div>
            </article>
          ))}
        </div>
      </Modal>
    </div>
  );
}
