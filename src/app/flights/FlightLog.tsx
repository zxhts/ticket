"use client";

import JourneyMap from "@/src/frontend/components/JourneyMap";
import { useState } from "react";
import { ClockCircleOutlined, EnvironmentOutlined, GlobalOutlined, SendOutlined } from "@ant-design/icons";
import AddFlight from "./AddFlight";
import { flights as original, totals as baseline, type Flight } from "./flights";

function minutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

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
      minutes: sum.minutes + ((minutes(f.arrival) - minutes(f.departure) + 1440) % 1440),
      km: sum.km + (f.km ?? 0),
    }),
    baseline,
  );
  const missingKm = added.filter((f) => !f.km).length;
  const years = Array.from(new Set(flights.map((f) => f.date.slice(0, 4))));
  const airlines = Array.from(new Set(flights.map((f) => f.airline)));
  const airports = flights.flatMap((f) => [f.from, f.to]).map((name) => name.replace(/ T\d+$/, ""));
  const frequency = Array.from(new Set(airports), (name) => ({
    name,
    count: airports.filter((a) => a === name).length,
  })).sort((a, b) => b.count - a.count);

  const [year, setYear] = useState("");
  const [airline, setAirline] = useState("");
  const shown = flights.filter((f) => f.date.startsWith(year) && (!airline || f.airline === airline));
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
        </div>
        <div className="rail-metric">
          <span>
            <ClockCircleOutlined />
            累计时长
          </span>
          <strong>
            {Math.floor(totals.minutes / 60)} 小时 {totals.minutes % 60} 分
          </strong>
        </div>
        <div className="rail-metric">
          <span>
            <GlobalOutlined />
            累计里程
          </span>
          <strong>{totals.km.toLocaleString("en-US")} km</strong>
          {missingKm > 0 && <small>{missingKm} 趟未计里程</small>}
        </div>
        <div className="rail-metric">
          <span>
            <EnvironmentOutlined />
            起降机场
          </span>
          <strong>{frequency.length} 座</strong>
        </div>
      </div>
      <div className="flight-map-filters">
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
      <JourneyMap key={year + airline + added.length} mode="flight" records={shown} />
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
        <aside>
          <section className="panel">
            <div className="chart-head">
              <h3>年度飞行次数</h3>
              <span>全部航班</span>
            </div>
            {years.map((y) => {
              const count = flights.filter((f) => f.date.startsWith(y)).length;
              return (
                <div className="air-bar" key={y}>
                  <span>{y}</span>
                  <div>
                    <i style={{ width: (count / flights.length) * 100 + "%" }} />
                  </div>
                  <b>{count} 次</b>
                </div>
              );
            })}
          </section>
          <section className="panel">
            <div className="chart-head">
              <h3>机场足迹</h3>
              <span>全部起降次数</span>
            </div>
            {frequency.map(({ name, count }) => (
              <div key={name} className="air-frequency">
                <span>{name}</span>
                <b>{count} 次</b>
              </div>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}
