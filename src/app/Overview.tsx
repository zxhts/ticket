"use client";
import { useState } from "react";
import AnnualReport from "./AnnualReport";
import { Modal } from "antd";
import { DistributionRing } from "@/src/frontend/components/DashboardCharts";
import { flightFare, flightTotals, type FlightRecord } from "./flights/flights";
import {
  ArrowRightOutlined,
  EnvironmentOutlined,
  WalletOutlined,
  CompassOutlined,
  SendOutlined,
  TrophyOutlined,
  CalendarOutlined,
  FlagOutlined,
  StarOutlined,
} from "@ant-design/icons";

export type Trip = {
  id: string;
  date: string;
  code: string;
  from: string;
  to: string;
  category?: string;
  seatNo?: string;
  fare?: number;
  cities: string[];
} & ({ air: false } | ({ air: true } & FlightRecord));
type Detail = { title: string; rows: Trip[]; cities?: boolean };

export default function Overview({ records }: { records: Trip[] }) {
  const [year, setYear] = useState("");
  const [report, setReport] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);
  const options = Array.from(new Set(records.map((t) => t.date.slice(0, 4))));
  const trips = records.filter((t) => t.date.startsWith(year));
  const rail = trips.filter((t) => !t.air);
  const air = trips.filter((t) => t.air);
  const open = (title: string, rows: Trip[], cities = false) => setDetail({ title, rows, cities });
  const visits = new Map<string, number>();
  for (const t of trips) for (const c of t.cities) visits.set(c, (visits.get(c) ?? 0) + 1);
  const favorite = [...visits].sort((a, b) => b[1] - a[1])[0];
  const firstFlight = air.at(-1);
  const km = flightTotals(air);
  const priced = trips.filter((t) => t.fare != null);
  const cost = priced.reduce((sum, t) => sum + Math.round((t.fare ?? 0) * 100), 0) / 100;
  const oldest = Number(trips.at(-1)?.date.slice(0, 4));
  const newest = Number(trips[0]?.date.slice(0, 4));
  const periods = Array.from({ length: year ? 12 : trips.length ? newest - oldest + 1 : 0 }, (_, i) => {
    const label = year ? i + 1 + "月" : String(oldest + i);
    const rows = trips.filter((t) => (year ? Number(t.date.slice(5, 7)) === i + 1 : t.date.startsWith(label)));
    const flights = rows.filter((t) => t.air).length;
    return { label, rows, total: rows.length, rail: rows.length - flights, air: flights };
  });
  const peak = periods.reduce<(typeof periods)[number] | undefined>(
    (best, p) => (!best || p.total > best.total ? p : best),
    undefined,
  );
  const modes = [
    { label: "铁路", value: rail.length },
    { label: "飞行", value: air.length },
  ];
  const longest = air.filter((f) => f.km).sort((a, b) => b.km! - a.km!)[0];
  const railCount = rail.length;
  return (
    <div className="overview">
      <header className="rail-hero">
        <div>
          <small>TRAVEL ATLAS</small>
          <h2>我的出行总览</h2>
          <p>
            {trips.length ? trips.at(-1)!.date.slice(0, 10) + " — " + trips[0].date.slice(0, 10) : "从第一趟行程开始"}
          </p>
        </div>
      </header>
      <div className="rail-filters">
        <strong>出行总览</strong>
        <button className="report-launch" disabled={!options.length} onClick={() => setReport(year || options[0])}>
          年度报告
        </button>
        <label>
          <CalendarOutlined />
          <select aria-label="年份" value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">全部年份</option>
            {options.map((y) => (
              <option key={y} value={y}>
                {y} 年
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="rail-metrics">
        {[
          {
            icon: <CompassOutlined />,
            title: "累计出行",
            value: trips.length + " 次",
            note: rail.length + " 次铁路 · " + air.length + " 次飞行",
            rows: trips,
          },
          {
            icon: <WalletOutlined />,
            title: "累计支出",
            value: priced.length ? flightFare(cost) : "—",
            note: priced.length + " 趟已填票价 · " + (trips.length - priced.length) + " 趟未填",
            rows: priced,
          },
          {
            icon: <EnvironmentOutlined />,
            title: "到访城市",
            value: visits.size + " 座",
            note: "按起终点城市去重",
            rows: trips.filter((t) => t.cities.length),
            cities: true,
          },
          {
            icon: <SendOutlined />,
            title: "飞行里程",
            value: km.km ? km.km.toLocaleString("en-US") + " km" : "—",
            note: km.missingKm ? km.missingKm + " 趟未计里程" : air.length + " 趟航班",
            rows: air,
          },
        ].map(({ icon, title, value, note, rows, cities }) => (
          <button className="rail-metric" key={title} disabled={!rows.length} onClick={() => open(title, rows, cities)}>
            <span>
              {icon}
              {title}
            </span>
            <strong>{value}</strong>
            <small>{note}</small>
          </button>
        ))}
      </div>
      <div className="rail-feature">
        <section className="panel">
          <div className="chart-head">
            <h3>{year ? year + " 年 · 月度出行趋势" : "年度出行趋势"}</h3>
            <span className="mode-key">
              铁路　<b>飞行</b>
            </span>
          </div>
          {peak ? (
            <div className="year-bars" data-monthly={!!year}>
              {periods.map((y) => (
                <button
                  key={y.label}
                  disabled={!y.total}
                  aria-label={y.label + " · " + y.total + " 趟"}
                  onClick={() => open(y.label + (year ? "" : " 年") + "出行", y.rows)}
                >
                  <em>
                    {y.label} · 铁路 {y.rail} 次 · 飞行 {y.air} 次
                  </em>
                  <b>{y.total}</b>
                  <i style={{ height: (y.air / peak.total) * 155 }} />
                  <i style={{ height: (y.rail / peak.total) * 155 }} />
                  <span>{y.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <p>暂无行程</p>
          )}
        </section>
        <section className="panel">
          <div className="chart-head">
            <h3>出行方式</h3>
            <span>按行程次数</span>
          </div>
          {trips.length ? (
            <DistributionRing
              points={modes}
              onSelect={(name) => open(name + "行程", name === "铁路" ? rail : air)}
              onTotal={() => open("全部行程", trips)}
            />
          ) : (
            <p>暂无行程</p>
          )}
        </section>
      </div>
      <section className="panel">
        <div className="chart-head">
          <h3>出行成就</h3>
          <span>{year ? year + " 年" : "个人里程碑"}</span>
        </div>
        <div className="badges">
          {railCount > 0 && (
            <button onClick={() => open("铁路行程", rail)}>
              <TrophyOutlined />
              <span>
                铁路足迹<strong>乘车 {railCount} 次</strong>
              </span>
            </button>
          )}
          {firstFlight && (
            <button onClick={() => open("首次飞行", [firstFlight])}>
              <SendOutlined />
              <span>
                {year ? "年内首次飞行" : "首次飞行"} · {firstFlight.date.slice(0, 10)}
                <strong>
                  {firstFlight.from} → {firstFlight.to}
                </strong>
              </span>
            </button>
          )}
          {favorite && (
            <button
              onClick={() =>
                open(
                  favorite[0],
                  trips.filter((t) => t.cities.includes(favorite[0])),
                )
              }
            >
              <FlagOutlined />
              <span>
                最常往来
                <strong>
                  {favorite[0]} · {favorite[1]} 趟
                </strong>
              </span>
            </button>
          )}
          {longest ? (
            <button onClick={() => open("最远航班", [longest])}>
              <StarOutlined />
              <span>
                已填里程中最远航班
                <strong>
                  {longest.number} · {longest.km} km
                </strong>
              </span>
            </button>
          ) : (
            peak && (
              <button onClick={() => open(peak.label + " 出行", peak.rows)}>
                <CalendarOutlined />
                <span>
                  {year ? "出行最多的月份" : "出行最多的一年"}
                  <strong>
                    {peak.label}
                    {!year && " 年"} · {peak.total} 趟
                  </strong>
                </span>
              </button>
            )
          )}
          {!peak && "添加行程后点亮成就"}
        </div>
      </section>
      <Timeline key={year} trips={trips} onSelect={(t) => open(t.code, [t])} />
      {report && (
        <AnnualReport
          rows={records.filter((r) => r.date.startsWith(report))}
          year={report}
          years={options}
          change={setReport}
        />
      )}
      {detail && <TripDetails detail={detail} year={year} onClose={() => setDetail(null)} />}
    </div>
  );
}

function TripDetails({ detail, year, onClose }: { detail: Detail; year: string; onClose: () => void }) {
  const [city, setCity] = useState("");
  const [mode, setMode] = useState("");
  const cities = Array.from(new Set(detail.rows.flatMap((t) => t.cities))).sort((a, b) => a.localeCompare(b, "zh-CN"));
  const rows = detail.rows.filter((t) => (!city || t.cities.includes(city)) && (!mode || t.air === (mode === "飞行")));
  const mixed = detail.rows.some((t) => t.air) && detail.rows.some((t) => !t.air);
  const mileage = detail.title === "飞行里程";
  return (
    <Modal
      open
      onCancel={onClose}
      title={[year && year + " 年", detail.title, rows.length + " 趟"].filter(Boolean).join(" · ")}
      footer={null}
      width={660}
    >
      <div className="overview-detail">
        {(mixed || detail.cities) && (
          <div className="air-select">
            {detail.cities && (
              <select aria-label="到访城市" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="">全部城市（{cities.length}）</option>
                {cities.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            )}
            {mixed && (
              <select aria-label="出行方式" value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="">全部方式</option>
                <option>铁路</option>
                <option>飞行</option>
              </select>
            )}
          </div>
        )}
        {mileage && rows.some((t) => t.air && !t.km) && <p>原始航班仅提供累计里程，未填写的单程里程无法按年份拆分。</p>}
        <div className="detail-list" key={city + mode}>
          {rows.map((t) => (
            <article className="record" key={String(t.air) + t.id}>
              <div>
                <strong>
                  {t.from} → {t.to}
                </strong>
                <div className="meta">
                  {t.date}
                  {t.air && " — " + (t.arrival < t.departure ? "次日 " : "") + t.arrival} · {t.air ? t.airline : "铁路"}{" "}
                  {t.code}
                </div>
                <div className="meta">
                  {[t.category, t.seatNo, t.air && t.km ? t.km + " km" : mileage ? "单程里程未填" : ""]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
              <div className="price">{flightFare(t.fare)}</div>
            </article>
          ))}
          {!rows.length && <p>暂无匹配行程</p>}
        </div>
      </div>
    </Modal>
  );
}

function Timeline({ trips, onSelect }: { trips: Trip[]; onSelect: (t: Trip) => void }) {
  const [mode, setMode] = useState("全部");
  const [count, setCount] = useState(12);
  const rows = trips.filter((t) => mode === "全部" || t.air === (mode === "飞行"));
  return (
    <section className="panel trip-timeline">
      <div className="chart-head">
        <h3>出行时间轴</h3>
        <div className="rail-switch">
          {["全部", "铁路", "飞行"].map((name) => (
            <button
              key={name}
              aria-pressed={mode === name}
              onClick={() => {
                setMode(name);
                setCount(12);
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      {rows.slice(0, count).map((t, i) => (
        <div key={String(t.air) + t.id}>
          {rows[i - 1]?.date.slice(0, 7) !== t.date.slice(0, 7) && (
            <h4>
              {t.date.slice(0, 4)} 年 {Number(t.date.slice(5, 7))} 月
            </h4>
          )}
          <button className="latest" data-air={t.air} onClick={() => onSelect(t)}>
            <time>{t.date.slice(5)}</time>
            <b>
              {t.air ? "飞行" : "铁路"} · {t.code}
            </b>
            <strong>
              {t.from} → {t.to}
            </strong>
            <span>{flightFare(t.fare)}</span>
            <ArrowRightOutlined />
          </button>
        </div>
      ))}
      {!rows.length && <p>暂无匹配行程</p>}
      {count < rows.length && (
        <button className="ghost-btn" onClick={() => setCount(count + 24)}>
          加载更多 · 已显示 {count} / {rows.length} 趟
        </button>
      )}
    </section>
  );
}
