import { useState } from "react";
import { stationCityMap } from "../utils/stationCities";
import type { TravelRecord } from "@/src/backend/types/travel";
import type { Flight } from "@/src/app/flights/flights";

const empty = { query: "", year: "", month: "", min: "", max: "" };
type Filters = typeof empty;
export function useTripFilters() {
  const [filters, setFilters] = useState(empty);
  return { filters, setFilters, clear: () => setFilters(empty) };
}
export function matchesTrip(row: Flight | TravelRecord, f: Filters) {
  if (!row.date.startsWith(f.year) || (f.month && row.date.slice(5, 7) !== f.month)) return false;
  if ((f.min || f.max) && (row.fare == null || row.fare < Number(f.min) || (f.max !== "" && row.fare > Number(f.max))))
    return false;
  if (!f.query.trim()) return true;
  const fields =
    "train" in row
      ? [row.train, row.seat, row.seatNo, row.remark, stationCityMap[row.from], stationCityMap[row.to]]
      : [row.number, row.airline, row.cabin, row.seat];
  const text = [row.from, row.to, row.date, ...fields].join(" ").toLowerCase();
  return f.query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((term) => text.includes(term));
}
export function TripFilters({
  filters: f,
  setFilters,
  clear,
  years,
}: { years?: string[] } & ReturnType<typeof useTripFilters>) {
  const change = (key: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFilters({ ...f, [key]: e.target.value });
  return (
    <div className="trip-filters">
      <input
        aria-label="搜索行程"
        type="search"
        placeholder={years ? "车次、城市、车站、座位号" : "航班号、城市、机场、座位号"}
        value={f.query}
        onChange={change("query")}
      />
      {years && (
        <select aria-label="行程年份" value={f.year} onChange={change("year")}>
          <option value="">全部年份</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y} 年
            </option>
          ))}
        </select>
      )}
      <select aria-label="行程月份" value={f.month} onChange={change("month")}>
        <option value="">全部月份</option>
        {Array.from({ length: 12 }, (_, i) => (
          <option key={i} value={String(i + 1).padStart(2, "0")}>
            {i + 1} 月
          </option>
        ))}
      </select>
      <div>
        <input
          type="number"
          min="0"
          step="0.01"
          value={f.min}
          onChange={change("min")}
          aria-label="最低票价"
          placeholder="最低价 ¥"
        />
        至
        <input
          type="number"
          min="0"
          step="0.01"
          value={f.max}
          onChange={change("max")}
          aria-label="最高票价"
          placeholder="最高价 ¥"
        />
      </div>
      <button type="button" className="ghost-btn" onClick={clear}>
        重置筛选
      </button>
      {f.max && Number(f.min) > Number(f.max) && <small role="alert">最低价不能高于最高价</small>}
    </div>
  );
}
