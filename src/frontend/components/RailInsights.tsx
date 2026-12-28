"use client";
import React, { memo } from "react";
import * as echarts from "echarts/core";
import { TreemapChart } from "echarts/charts";
import { ChartHead, EChart, DistributionRing, getCountSeries } from "./DashboardCharts";
import { chartTooltip } from "../utils/chartTheme";
import type { TravelRecord as Trip } from "@/src/backend/types/travel";
import { fmtMoney } from "../utils/travel";
import { Stations, Flows, Calendar, Clock } from "./TravelInsights";
import { ChartGroup } from "./ViewTools";

echarts.use([TreemapChart]);
type Open = (title: string, rows: Trip[]) => void;
type Base = { rows: Trip[]; open: Open; cityOf: (station: string) => string };
const route = (r: Trip) => r.from + " → " + r.to;
const tooltip = { ...chartTooltip, renderMode: "richText" };
export const RailInsights = memo(function RailInsights({
  rows,
  open,
  cityOf,
  typeOf,
}: Base & { typeOf: (train: string) => string }) {
  const types = getCountSeries(rows, (r) => typeOf(r.train));
  const trains = getCountSeries(rows, (r) => r.train).slice(0, 10);
  const sorted = [...rows].sort((a, b) => b.fare - a.fare);
  const sides = ["from", "to"] as const;
  return (
    <>
      <section className="panel train-types" data-jump="车次与站点">
        <ChartHead title="车次类型占比" desc={types.length + " 种车型"} />
        <DistributionRing
          points={types}
          onSelect={(label) =>
            open(
              label,
              rows.filter((r) => typeOf(r.train) === label),
            )
          }
        />
      </section>
      <section className="panel rail-board">
        <ChartHead title="常乘车次" desc="乘坐次数 · Top 10" />
        {trains.map(({ label, value }, i) => (
          <button
            key={label}
            onClick={() =>
              open(
                label,
                rows.filter((r) => r.train === label),
              )
            }
          >
            <i>{String(i + 1).padStart(2, "0")}</i>
            <b>{label}</b>
            <span className="rank-dots">
              {Array.from({ length: 10 }, (_, j) => (
                <i key={j} style={{ opacity: j < Math.round((value * 10) / trains[0].value) ? 1 : 0.12 }} />
              ))}
            </span>
            <strong>{value} 次</strong>
          </button>
        ))}
      </section>
      {sides.map((side) => {
        const title = side === "from" ? "热门出发车站" : "热门到达车站";
        return (
          <section key={title} className="panel">
            <ChartHead title={title} desc="按次数 · Top 10" />
            <Stations
              points={getCountSeries(rows, (r) => r[side]).slice(0, 10)}
              select={(name) =>
                open(
                  title + " · " + name,
                  rows.filter((r) => r[side] === name),
                )
              }
            />
          </section>
        );
      })}
      {sides.map((side, i) => {
        const title = i ? "热门到达城市" : "热门出发城市";
        const points = getCountSeries(rows, (r) => cityOf(r[side])).slice(0, 10);
        return (
          <section key={title} className="panel rail-tree">
            <ChartHead title={title} desc="按次数 · Top 10" />
            <EChart
              option={{
                tooltip: { ...tooltip, formatter: "{b} · {c} 次" },
                series: [
                  {
                    type: "treemap",
                    left: 0,
                    right: 0,
                    top: 8,
                    bottom: 0,
                    roam: false,
                    nodeClick: false,
                    breadcrumb: { show: false },
                    visibleMin: 0,
                    itemStyle: { gapWidth: 4, borderWidth: 0, borderColor: "#101c31", borderRadius: 6 },
                    label: {
                      show: true,
                      formatter: "{b}\n{c} 次",
                      color: "#eff9ff",
                      fontSize: 13,
                      lineHeight: 20,
                      textBorderWidth: 0,
                    },
                    data: points.map(({ label, value }, j) => ({
                      name: label,
                      value,
                      itemStyle: {
                        color: (i
                          ? ["#14736f", "#1b5766", "#286a8c", "#21526e", "#285677"]
                          : ["#255fb1", "#284d95", "#465199", "#23658d", "#34517b"])[j % 5],
                      },
                    })),
                  },
                ],
              }}
              onChartClick={(p) =>
                open(
                  title + " · " + p.name,
                  rows.filter((r) => cityOf(r[side]) === p.name),
                )
              }
            />
            <div className="tree-key">
              {points.map(({ label, value }) => (
                <button
                  key={label}
                  onClick={() =>
                    open(
                      title + " · " + label,
                      rows.filter((r) => cityOf(r[side]) === label),
                    )
                  }
                >
                  {label} <b>{value}</b>
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <Flows rows={rows} open={open} />
      {[sorted.slice(0, 10), sorted.slice(-10).reverse()].map((list, i) => (
        <section className={"panel rail-board " + (i ? "low" : "high")} key={i} data-jump={i ? undefined : "票价排行"}>
          <ChartHead title={i ? "单次最低票价" : "单次最贵票价"} desc="Top 10" />
          {list.map((r, j) => (
            <button key={r.id} onClick={() => open(r.train + " · " + route(r), [r])}>
              <i>{String(j + 1).padStart(2, "0")}</i>
              <b>{r.train}</b>
              <span>{route(r)}</span>
              <time>{r.date.slice(0, 10)}</time>
              <strong>{fmtMoney(r.fare)}</strong>
            </button>
          ))}
        </section>
      ))}
    </>
  );
});

function position(r: Trip) {
  if (!["一等座", "二等座"].includes(r.seat)) return "";
  const letter = r.seatNo?.toUpperCase().match(/([ABCDF])号?$/)?.[1];
  if (letter === "F" || letter === "A") return "靠窗";
  if (letter === "C" || letter === "D") return "过道";
  return letter === "B" && r.seat === "二等座" ? "中间座" : "";
}

export const RailExtras = memo(function RailExtras({
  rows,
  history,
  cityOf,
  open,
  year,
}: Base & { history: Trip[]; year: string }) {
  const identified = rows.filter(position);
  const byFare = [...rows].sort((a, b) => b.fare - a.fare);
  const times = rows.map((r) => r.date.slice(11, 16)).sort();
  const frequent = getCountSeries(rows, (r) => r.train)[0];
  // A city only lights up on its first visit in the full history.
  const first = new Map<string, string>();
  for (const r of history) for (const station of [r.from, r.to]) first.set(cityOf(station), r.date.slice(0, 10));
  const arrivals = new Map<string, Trip[]>();
  for (const r of rows)
    for (const name of new Set([cityOf(r.from), cityOf(r.to)])) {
      if (first.get(name) !== r.date.slice(0, 10)) continue;
      if (!arrivals.has(name)) arrivals.set(name, []);
      arrivals.get(name)!.push(r);
    }
  const groups = Array.from(
    new Set(Array.from(arrivals.keys(), (city) => first.get(city)!.slice(0, year === "全部" ? 4 : 7))),
  );
  return (
    <ChartGroup title="出行档案">
      <div className="dashboard-grid rail-extras">
        <div className="dashboard-wide personal-best">
          {[
            { name: "最高票价", value: fmtMoney(byFare[0].fare), items: rows.filter((r) => r.fare === byFare[0].fare) },
            { name: "最常乘坐", value: frequent.label, items: rows.filter((r) => r.train === frequent.label) },
            ...[times[0], times.at(-1)!].map((v, i) => ({
              name: i ? "最晚出发" : "最早出发",
              value: v,
              items: rows.filter((r) => r.date.slice(11, 16) === v),
            })),
          ].map(({ name, value, items }) => (
            <button key={name} className="rail-metric" onClick={() => open(name, items)}>
              <span>{name}</span>
              <strong>{value}</strong>
              <small>{items.length} 趟行程</small>
            </button>
          ))}
        </div>
        <Calendar rows={rows} open={open} />
        <div className="dashboard-wide dashboard-grid rail-preferences">
          <Clock rows={rows} open={open} />
          <section className="panel">
            <ChartHead title="座位偏好" desc={identified.length + " / " + rows.length + " 趟可识别"} />
            {identified.length ? (
              <DistributionRing
                points={getCountSeries(identified, position)}
                onSelect={(name) =>
                  open(
                    name,
                    identified.filter((r) => position(r) === name),
                  )
                }
              />
            ) : (
              <p>没有可识别的座位号</p>
            )}
            <p>仅按一、二等座的字母座号推断，未计入卧铺及纯数字座号。</p>
          </section>
        </div>
        <section className="panel dashboard-wide">
          <ChartHead title="新点亮的城市" desc="按铁路历史首次到访日" />
          <div className="city-trail">
            {groups.map((period) => (
              <div key={period}>
                <b>{period}</b>
                {Array.from(arrivals)
                  .filter(([city]) => first.get(city)?.startsWith(period))
                  .map(([city, items]) => (
                    <button key={city} onClick={() => open(city + " · 首次到访", items)}>
                      {city}
                    </button>
                  ))}
              </div>
            ))}
            {!groups.length && <p>当前筛选下没有新点亮的城市</p>}
          </div>
        </section>
      </div>
    </ChartGroup>
  );
});
