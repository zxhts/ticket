"use client";

import { getCountSeries } from "@/src/frontend/components/DashboardCharts";
import JourneyMap from "@/src/frontend/components/JourneyMap";
import { useState } from "react";
import { ClockCircleOutlined, EnvironmentOutlined, GlobalOutlined, SendOutlined } from "@ant-design/icons";
import FlightAnalytics from "./FlightAnalytics";
import AddFlight from "./AddFlight";
import { airportName, elapsedMinutes, flights as original, totals as baseline, type Flight } from "./flights";

function Plane() {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" fill="currentColor">
      <path d="M60 32q0-3-9-4l-12-1L22 4h-6l8 23-13 1-6-8H1l3 12-3 12h4l6-8 13 1-8 23h6l17-23 12-1q9-1 9-4" />
    </svg>
  );
}

export default function FlightLog({ initial }: { initial: Flight[] }) {
  const [added, setAdded] = useState(initial);
  const [saved, setSaved] = useState("");
  const flights = [...original, ...added].sort((a, b) => (b.date + b.departure).localeCompare(a.date + a.departure));
  const totals = added.reduce(
    (sum, f) => ({
      minutes: sum.minutes + elapsedMinutes(f),
      km: sum.km + (f.km ?? 0),
    }),
    baseline,
  );
  const missingKm = added.filter((f) => !f.km).length;
  const years = Array.from(new Set(flights.map((f) => f.date.slice(0, 4))));
  const airlines = Array.from(new Set(flights.map((f) => f.airline)));
  const airports = flights.flatMap((f) => [f.from, f.to]).map(airportName);

  const [year, setYear] = useState("");
  const [airline, setAirline] = useState("");
  const shown = flights.filter((f) => f.date.startsWith(year) && (!airline || f.airline === airline));
  const frequency = getCountSeries(
    shown.flatMap((f) => [f.from, f.to]),
    airportName,
  );
  return (
    <div className="flight-log">
      <header className="rail-hero">
        <div>
          <small>FLIGHT LOG</small>
          <h2>飞行行程</h2>
          <p>
            {years.at(-1)} — {years[0]} · {added.length ? "个人飞行记录" : "航旅纵横"}
          </p>
        </div>
        <div className="air-trail">
          <Plane />
        </div>
      </header>
      <div className="rail-metrics">
        <div className="rail-metric">
          <span>
            <SendOutlined />
            累计飞行
          </span>
          <strong>{flights.length} 次</strong>
          <small>{airlines.length} 家航空公司</small>
        </div>
        <div className="rail-metric">
          <span>
            <ClockCircleOutlined />
            累计时长
          </span>
          <strong>
            {Math.floor(totals.minutes / 60)} 小时 {totals.minutes % 60} 分
          </strong>
          <small>平均每趟 {Math.round(totals.minutes / flights.length)} 分钟</small>
        </div>
        <div className="rail-metric">
          <span>
            <GlobalOutlined />
            累计里程
          </span>
          <strong>{totals.km.toLocaleString("en-US")} km</strong>
          {!missingKm && <small>平均每趟 {Math.round(totals.km / flights.length).toLocaleString("en-US")} km</small>}
          {missingKm > 0 && <small>{missingKm} 趟未计里程</small>}
        </div>
        <div className="rail-metric">
          <span>
            <EnvironmentOutlined />
            起降机场
          </span>
          <strong>{new Set(airports).size} 座</strong>
          <small>按机场合并航站楼</small>
        </div>
      </div>
      <div className="flight-map-filters">
        <span className="flight-note">下方分析 · {shown.length} 趟航班</span>
        <AddFlight
          airlines={airlines}
          airports={airports}
          onSave={(f) => {
            setAdded((prev) => [f, ...prev]);
            setYear("");
            setAirline("");
            setSaved(f.date + " · " + f.number + " 已保存");
          }}
        />
        {saved && <span role="status">{saved}</span>}
        <div className="air-select">
          <select aria-label="飞行年份" value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">全部年份</option>
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
          <select aria-label="航空公司" value={airline} onChange={(e) => setAirline(e.target.value)}>
            <option value="">全部航司</option>
            {airlines.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
      </div>
      {shown.length > 0 && (
        <FlightAnalytics key={year + "-" + airline + "-" + added.length} rows={shown} year={year}>
          <JourneyMap mode="flight" records={shown} />
        </FlightAnalytics>
      )}
      <div className="air-grid">
        <section className="panel">
          <div className="chart-head">
            <h3>历史航班 · {shown.length} 次</h3>
          </div>
          {shown.map((f) => (
            <article key={f.date + f.number}>
              <div className="air-id">
                <time>{f.date}</time>
                <b>{f.number}</b>
                <span>{f.airline}</span>
              </div>
              <div className="air-stop">
                <b>{f.departure}</b>
                {f.from}
              </div>
              <div className="air-path">
                <Plane />
              </div>
              <div className="air-stop">
                <b>
                  {f.arrival}
                  {f.arrival < f.departure && <sup>+1</sup>}
                </b>
                {f.to}
              </div>
            </article>
          ))}
          {!shown.length && (
            <p className="air-empty">
              没有匹配的航班{" "}
              <button
                className="ghost-btn"
                onClick={() => {
                  setYear("");
                  setAirline("");
                }}
              >
                清除筛选
              </button>
            </p>
          )}
        </section>
        {shown.length > 0 && (
          <aside>
            <section className="panel">
              <div className="chart-head">
                <h3>机场足迹</h3>
                <span>本次筛选 · 起降次数</span>
              </div>
              {frequency.map(({ label: name, value: count }) => (
                <div key={name} className="air-frequency">
                  <span>{name}</span>
                  <b>{count} 次</b>
                </div>
              ))}
            </section>
          </aside>
        )}
      </div>
    </div>
  );
}
