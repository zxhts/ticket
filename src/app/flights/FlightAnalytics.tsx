"use client";

import { useState, type ReactNode } from "react";
import { ChartGroup } from "@/src/frontend/components/ViewTools";
import { Calendar, Clock, WeekRadar, Stations, Flows } from "@/src/frontend/components/TravelInsights";
import * as echarts from "echarts/core";
import { TreemapChart } from "echarts/charts";
import {
  ActivityGrid,
  ChartHead,
  DistributionRing,
  EChart,
  distribution,
  getCountSeries,
  trend,
} from "@/src/frontend/components/DashboardCharts";
import { palette, chartTooltip } from "@/src/frontend/utils/chartTheme";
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

echarts.use([TreemapChart]);
const priceLabels = ["<500", "500–999", "1000–1499", "1500–1999", "2000–2999", "≥3000"];
const route = (f: Flight) => [airportName(f.from), airportName(f.to)].sort().join(" ↔ ");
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
  open,
}: {
  rows: Flight[];
  year: string;
  children: ReactNode;
  open: (title: string, flights: Flight[]) => void;
}) {
  const [monthly, setMonthly] = useState(false);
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
  const frequency = getCountSeries(
    rows.flatMap((f) => [f.from, f.to]),
    airportName,
  );
  const airportDetails = (name: string) =>
    open(
      name + " · 起降明细",
      rows.filter((f) => airportName(f.from) === name || airportName(f.to) === name),
    );
  const longest = [...rows].sort((a, b) => elapsedMinutes(b) - elapsedMinutes(a));
  const flightsByRoute = getCountSeries(rows, route).slice(0, 10);
  return (
    <div className="dashboard-grid flight-analytics">
      <div data-jump="费用概览" className="dashboard-wide rail-metrics fare-metrics">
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
      <div data-jump="飞行趋势" className="dashboard-wide rail-feature">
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
            clickLabels={periods}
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
            onTotal={() => open("航空公司", rows)}
            onSelect={(name) =>
              open(
                name,
                rows.filter((f) => f.airline === name),
              )
            }
          />
        </section>
      </div>
      <div data-jump="支出与舱位" className="dashboard-wide rail-feature">
        <section className="panel">
          <ChartHead title="机票支出趋势" desc={byMonth ? "按月 · 已填票价" : "按年 · 已填票价"} />
          {priced.length ? (
            <EChart
              clickLabels={periods}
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
              onTotal={() => open("舱位明细", cabinRows)}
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
        <>
          <section data-jump="票价分布" className="panel flight-price">
            <ChartHead title="票价分布（整元）" desc="已填票价 · 次" />
            <EChart
              clickLabels={priceLabels}
              option={distribution(
                priceLabels,
                bins.map((g) => g.length),
                palette.violet,
                "step",
              )}
              onChartClick={(p) => open("票价分布 · " + p.name, bins[Number(p.dataIndex)])}
            />
          </section>
          <section className="panel">
            <ChartHead title="各航司机票支出" desc="合计 · 元" />
            <div className="carrier-spend">
              {getCountSeries(priced, (f) => f.airline)
                .map(({ label }) => {
                  const items = priced.filter((f) => f.airline === label);
                  return { label, items, cost: sumFare(items) };
                })
                .sort((a, b) => b.cost - a.cost)
                .map(({ label, items, cost }) => (
                  <button key={label} onClick={() => open(label + " · 机票支出", items)}>
                    <span>{label}</span>
                    <i>
                      <i style={{ width: (total ? (cost / total) * 100 : 0) + "%" }} />
                    </i>
                    <b>{flightFare(cost)}</b>
                  </button>
                ))}
            </div>
          </section>
          {[
            { title: "单次最贵票价", list: priced.slice(-10).reverse() },
            { title: "单次最低票价", list: priced.slice(0, 10) },
          ].map(({ title, list }, i) => (
            <section
              className={"panel rail-board " + (i ? "low" : "high")}
              key={title}
              data-jump={i ? undefined : "票价排行"}
            >
              <ChartHead title={title} desc="Top 10" />
              {list.map((f, j) => (
                <button key={f.date + f.number} onClick={() => open(title + " · " + f.number, [f])}>
                  <i>{String(j + 1).padStart(2, "0")}</i>
                  <b>{f.number}</b>
                  <span>
                    {airportName(f.from)} → {airportName(f.to)}
                  </span>
                  <time>{f.date}</time>
                  <strong>{flightFare(f.fare)}</strong>
                </button>
              ))}
            </section>
          ))}
        </>
      )}
      {children}
      <ChartGroup title="飞行规律">
        <div className="dashboard-wide rail-patterns">
          {buckets.map(({ title, labels, index, color }, i) => {
            const bins = labels.map((_, i) => rows.filter((f) => index(f) === i));
            return (
              <section key={title} className="panel">
                <ChartHead title={title} desc="航班数 · 次" />
                {i === 1 ? (
                  <WeekRadar labels={labels} groups={bins} open={open} />
                ) : (
                  <EChart
                    clickLabels={labels}
                    option={distribution(
                      labels,
                      bins.map((g) => g.length),
                      color,
                      i === 0 ? "smooth" : "step",
                    )}
                    onChartClick={(p) => open(title + " · " + p.name, bins[Number(p.dataIndex)])}
                  />
                )}
              </section>
            );
          })}
        </div>
      </ChartGroup>
      <ActivityGrid hours={hours} week={week} title="起飞热力图" records={rows} open={open} />
      <ChartGroup title="机场与航线排行">
        <div className="dashboard-grid">
          {(["from", "to"] as const).map((side) => {
            const title = side === "from" ? "出发机场" : "到达机场";
            const name = (f: Flight) => airportName(f[side]);
            return (
              <section className="panel" key={side}>
                <ChartHead title={title} desc="按次数 · Top 10" />
                <Stations
                  points={getCountSeries(rows, name).slice(0, 10)}
                  select={(label) =>
                    open(
                      title + " · " + label,
                      rows.filter((f) => name(f) === label),
                    )
                  }
                />
              </section>
            );
          })}
          <Flows rows={rows} normalize={airportName} title="航线流向" open={open} />
          <section className="panel rail-tree" data-jump="机场足迹">
            <ChartHead title="机场足迹" desc="按起降次数 · 合并航站楼" />
            <EChart
              option={{
                tooltip: { ...chartTooltip, renderMode: "richText", formatter: "{b} · {c} 次" },
                media: [
                  {
                    query: { maxWidth: 420 },
                    option: {
                      series: [
                        {
                          label: {
                            fontSize: 11,
                            lineHeight: 14,
                            overflow: "break",
                            formatter: (p: { name: string; value: number }) => p.name + "\n" + p.value + " 次",
                          },
                        },
                      ],
                    },
                  },
                  { option: { series: [{ label: { fontSize: 13, lineHeight: 20, formatter: "{b}\n{c} 次" } }] } },
                ],
                series: [
                  {
                    type: "treemap",
                    roam: false,
                    nodeClick: false,
                    breadcrumb: { show: false },
                    top: 4,
                    left: 0,
                    bottom: 0,
                    right: 0,
                    itemStyle: { gapWidth: 4, borderWidth: 0, borderColor: "#101c31", borderRadius: 6 },
                    label: {
                      formatter: "{b}\n{c} 次",
                      fontSize: 13,
                      color: "#eefaff",
                      lineHeight: 20,
                      textBorderWidth: 0,
                    },
                    data: frequency.map(({ label, value }, i) => ({
                      name: label,
                      value,
                      itemStyle: { color: ["#16736f", "#23556f", "#2b698d", "#305599", "#435086"][i % 5] },
                    })),
                  },
                ],
              }}
              onChartClick={(p) => airportDetails(String(p.name))}
            />
            <div className="tree-key">
              {frequency.map(({ label, value }) => (
                <button key={label} onClick={() => airportDetails(label)}>
                  {label} <b>{value}</b>
                </button>
              ))}
            </div>
          </section>
          <section className="panel rail-board">
            <ChartHead title="常飞航线" desc="往返合并 · Top 10" />
            {flightsByRoute.map(({ label, value }, i) => (
              <button
                key={label}
                onClick={() =>
                  open(
                    label,
                    rows.filter((f) => route(f) === label),
                  )
                }
              >
                <i>{String(i + 1).padStart(2, "0")}</i>
                <span>{label}</span>
                <strong>{value} 次</strong>
              </button>
            ))}
          </section>
        </div>
      </ChartGroup>
      <ChartGroup title="飞行档案">
        <div className="dashboard-grid rail-extras">
          <Calendar rows={rows} open={open} title="年度飞行日历" />
          <div className="dashboard-wide dashboard-grid rail-preferences">
            <Clock rows={rows} open={open} title="起飞时钟" departure={(f) => f.departure} />
            <section className="panel rail-board">
              <ChartHead title="单程用时排行" desc="起降时间差 · Top 10" />
              {longest.slice(0, 10).map((f, i) => (
                <button key={f.date + f.number} onClick={() => open(f.number + " · 用时明细", [f])}>
                  <i>{String(i + 1).padStart(2, "0")}</i>
                  <b>{f.number}</b>
                  <span>
                    {airportName(f.from)} → {airportName(f.to)}
                  </span>
                  <strong>{elapsedMinutes(f)} 分钟</strong>
                </button>
              ))}
            </section>
          </div>
        </div>
      </ChartGroup>
    </div>
  );
}
