"use client";

import { getCountSeries } from "@/src/frontend/components/DashboardCharts";
import JourneyMap from "@/src/frontend/components/JourneyMap";
import { useState } from "react";
import { ClockCircleOutlined, EnvironmentOutlined, GlobalOutlined, SendOutlined } from "@ant-design/icons";
import FlightAnalytics from "./FlightAnalytics";
import FlightEditor from "./FlightEditor";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { EditOutlined, DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { airportName, elapsedMinutes, flightFare, flightTotals, type FlightRecord, type Flight } from "./flights";

function Plane() {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" fill="currentColor">
      <path d="M60 32q0-3-9-4l-12-1L22 4h-6l8 23-13 1-6-8H1l3 12-3 12h4l6-8 13 1-8 23h6l17-23 12-1q9-1 9-4" />
    </svg>
  );
}

export default function FlightLog({ initial, manage = false }: { initial: FlightRecord[]; manage?: boolean }) {
  const router = useRouter();
  const [editor, setEditor] = useState<{ flight?: FlightRecord; deleting?: boolean } | null>(null);
  const [saved, setSaved] = useState("");
  const flights = [...initial].sort((a, b) => (b.date + b.departure).localeCompare(a.date + a.departure));
  const totals = flightTotals(flights);
  const { missingKm } = totals;
  const years = Array.from(new Set(flights.map((f) => f.date.slice(0, 4))));
  const airlines = Array.from(new Set(flights.map((f) => f.airline)));
  const airports = flights.flatMap((f) => [f.from, f.to]).map(airportName);

  const [year, setYear] = useState("");
  const [airline, setAirline] = useState("");
  const serials = new Map(flights.map((flight, index) => [flight, flights.length - index]));
  const shown = flights.filter((f) => f.date.startsWith(year) && (!airline || f.airline === airline));
  const frequency = getCountSeries(
    shown.flatMap((f) => [f.from, f.to]),
    airportName,
  );
  return (
    <div className="flight-log">
      <header className="rail-hero">
        <div>
          <small>{manage ? "FLIGHT RECORDS" : "FLIGHT DASHBOARD"}</small>
          <h2>{manage ? "飞行行程管理" : "飞行统计看板"}</h2>
          <p>
            {years.length > 0 && years.at(-1) + " — " + years[0] + " · "}共 {flights.length} 趟航班
          </p>
        </div>
      </header>
      {!manage && (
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
            <small>
              {totals.useDuration
                ? "平均每趟 " + Math.round(totals.minutes / flights.length) + " 分钟"
                : "按起降时间计算"}
            </small>
          </div>
          <div className="rail-metric">
            <span>
              <GlobalOutlined />
              累计里程
            </span>
            <strong>
              {missingKm && missingKm === flights.length ? "待补充" : totals.km.toLocaleString("en-US") + " km"}
            </strong>
            {!missingKm && flights.length > 0 && (
              <small>平均每趟 {Math.round(totals.km / flights.length).toLocaleString("en-US")} km</small>
            )}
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
      )}
      <div className="flight-map-filters">
        {manage ? (
          <button className="primary-btn" onClick={() => setEditor({})}>
            <PlusOutlined />
            添加航班
          </button>
        ) : (
          <Link className="ghost-btn" href="/flights/records">
            管理航班
          </Link>
        )}
        <span className="flight-note">筛选结果 · {shown.length} 趟航班</span>
        {editor && (
          <FlightEditor
            airlines={airlines}
            airports={airports}
            flight={editor.flight}
            deleting={!!editor.deleting}
            onClose={() => setEditor(null)}
            onSave={(message) => {
              setEditor(null);
              setSaved(message);
              setYear("");
              setAirline("");
              router.refresh();
            }}
          />
        )}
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
      {!manage && shown.length > 0 && (
        <FlightAnalytics key={year + "-" + airline + "-" + flights.length} rows={shown} year={year}>
          <JourneyMap mode="flight" records={shown} />
        </FlightAnalytics>
      )}
      {!shown.length && (
        <p className="air-empty">
          {flights.length ? "没有匹配的航班" : "暂无航班记录"}{" "}
          {flights.length > 0 && (
            <button
              className="ghost-btn"
              onClick={() => {
                setYear("");
                setAirline("");
              }}
            >
              清除筛选
            </button>
          )}
        </p>
      )}
      {!manage && shown.length > 0 && (
        <div className="airport-summary">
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
        </div>
      )}
      {manage && shown.length > 0 && (
        <>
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
                  <div className="air-fare">
                    <b>{f.fare === undefined ? "票价未填" : flightFare(f.fare)}</b>
                    <span>
                      {f.cabin || "舱位未填"} · {f.seat || "座位未填"}
                    </span>
                  </div>
                  <div className="flight-actions">
                    <button className="ghost-btn" onClick={() => setEditor({ flight: f })}>
                      <EditOutlined />
                      编辑
                    </button>
                    <button className="flight-danger" onClick={() => setEditor({ flight: f, deleting: true })}>
                      <DeleteOutlined />
                      删除
                    </button>
                  </div>
                </article>
              ))}
            </section>
          </div>
          <section className="panel boarding-passes">
            <div className="chart-head">
              <h3>登机牌预览</h3>
              <span>最新在前 · 倒序编号</span>
            </div>
            <div className="ticket-grid">
              {shown.map((f) => (
                <BoardingPass key={f.date + f.number} flight={f} serial={serials.get(f)!} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function BoardingPass({ flight: f, serial }: { flight: Flight; serial: number }) {
  const duration = elapsedMinutes(f);
  return (
    <div className="ticket">
      <div className="ticket-top">
        <div>
          <p className="ticket-label">{f.airline} · BOARDING PASS</p>
          <h3 className="ticket-route">
            {f.number} · {f.date}
          </h3>
        </div>
        <div className="ticket-no">NO. {String(serial).padStart(2, "0")}</div>
      </div>
      <div className="ticket-body">
        <div className="ticket-meta">
          <span>起飞</span>
          <strong>{f.departure}</strong>
        </div>
        <div className="ticket-meta">
          <span>到达</span>
          <strong>
            {f.arrival}
            {f.arrival < f.departure && <sup> +1天</sup>}
          </strong>
        </div>
        <div className="ticket-meta">
          <span>舱位</span>
          <strong>{f.cabin || "未填写"}</strong>
        </div>
        <div className="ticket-meta">
          <span>座位号</span>
          <strong>{f.seat || "未填写"}</strong>
        </div>
        <div className="ticket-meta pass-fare">
          <span>票价</span>
          <strong>{flightFare(f.fare)}</strong>
        </div>
      </div>
      <div className="ticket-footer">
        <strong>{f.from}</strong>
        <div className="pass-duration">
          <Plane />
          {Math.floor(duration / 60)}小时{duration % 60}分
        </div>
        <strong>{f.to}</strong>
      </div>
    </div>
  );
}
