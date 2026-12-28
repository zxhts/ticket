"use client";
import { useRef, useState } from "react";
import { Modal } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import { flightFare } from "./flights/flights";
import type { Trip } from "./Overview";
import { saveSvg } from "@/src/frontend/utils/saveSvg";

export default function AnnualReport({
  rows,
  year,
  years,
  change,
}: {
  rows: Trip[];
  year: string;
  years: string[];
  change: (year: string) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const air = rows.filter((t) => t.air).length;
  const paid = rows.filter((t) => t.fare != null);
  const fare = paid.reduce((n, t) => n + Math.round((t.fare ?? 0) * 100), 0) / 100;
  const visits = new Map<string, number>();
  for (const row of rows) for (const name of row.cities) visits.set(name, (visits.get(name) ?? 0) + 1);
  const top = [...visits].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const months = Array.from({ length: 12 }, (_, i) => rows.filter((t) => Number(t.date.slice(5, 7)) === i + 1));
  const peak = Math.max(...months.map((m) => m.length));
  const days = new Set(rows.map((t) => t.date.slice(0, 10))).size;
  async function save() {
    setBusy(true);
    setError(false);
    try {
      await saveSvg(svg.current!, year + "-年度出行报告", 1800, 3000);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open width={570} title="年度出行报告" onCancel={() => change("")} footer={null}>
      <div className="report-actions">
        <select aria-label="报告年份" value={year} disabled={busy} onChange={(e) => change(e.target.value)}>
          {years.map((y) => (
            <option key={y} value={y}>
              {y} 年
            </option>
          ))}
        </select>
        <button disabled={busy} className="primary-btn" onClick={save}>
          <DownloadOutlined />
          {busy ? "正在生成…" : "保存高清长图"}
        </button>
      </div>
      {error && <p role="alert">图片生成失败，请重试。</p>}
      <svg
        ref={svg}
        xmlns="http://www.w3.org/2000/svg"
        width="720"
        height="1200"
        viewBox="0 0 720 1200"
        className="annual-report"
        fontFamily="Arial, PingFang SC, sans-serif"
        fill="#edf7ff"
      >
        <defs>
          <linearGradient id="report-bg" x2=".5" y2="1">
            <stop stopColor="#194177" />
            <stop offset=".48" stopColor="#0b1b35" />
            <stop offset="1" stopColor="#081628" />
          </linearGradient>
          <pattern id="report-grid" width="42" height="42" patternUnits="userSpaceOnUse">
            <path d="M0 42V0H42" fill="none" stroke="#77baff" strokeOpacity=".09" />
          </pattern>
        </defs>
        <rect width="720" height="1200" fill="url(#report-bg)" />
        <rect width="720" height="1200" fill="url(#report-grid)" />
        <g fill="none" stroke="#62cfff" strokeOpacity=".4">
          {[86, 124, 162, 200].map((r) => (
            <circle key={r} cx="640" cy="48" r={r} />
          ))}
          <path d="M325 228Q480 215 640 48" strokeWidth="3" strokeDasharray="8 8" />
        </g>
        <path d="M640 48l-7 24 10 14-6 5-13-11-19 11-4-4 13-18-10-15 4-4 16 8z" fill="#72ebdf" />
        <text x="46" y="65" letterSpacing="4" fontSize="19" fill="#8edcff">
          TRAVEL ATLAS / {year}
        </text>
        <text x="44" y="143" fontWeight="bold" fontSize="52">
          {year} 年出行报告
        </text>
        <text x="47" y="204" fontSize="23" fill="#bfd8ef">
          这一年，出行 {days} 天，往来 {visits.size} 座城市
        </text>
        {[
          [rows.length + " 趟", "累计出行"],
          [paid.length ? flightFare(fare) : "—", "已记录支出 · " + paid.length + " 趟"],
          [rows.length - air + " 趟", "铁路行程"],
          [air + " 趟", "飞行行程"],
        ].map(([value, label], i) => (
          <g key={label} transform={"translate(" + (44 + (i % 2) * 324) + " " + (252 + Math.floor(i / 2) * 128) + ")"}>
            <rect width="306" height="112" rx="16" fill="#142e50" stroke="#34587b" />
            <text x="22" y="37" fontSize="20" fill="#a7c9e7">
              {label}
            </text>
            <text
              x="22"
              y="85"
              fontSize={value.length > 11 ? 27 : 36}
              fontWeight="bold"
              fill={["#edf7ff", "#ffbf7b", "#82bcff", "#54e3d0"][i]}
            >
              {value}
            </text>
          </g>
        ))}
        <text x="44" y="563" fontSize="28" fontWeight="bold">
          每月出行
        </text>
        <text x="505" y="562" fill="#82bcff" fontSize="20">
          ● 铁路
        </text>
        <text x="604" y="562" fill="#54e3d0" fontSize="20">
          ● 飞行
        </text>
        {months.map((m, i) => {
          const h = (m.length / peak) * 140;
          const train = (m.filter((t) => !t.air).length / peak) * 140;
          return (
            <g key={i} transform={"translate(" + (69 + i * 53) + " 766)"} textAnchor="middle">
              <rect x="-15" y={-h} width="30" height={h - train} fill="#42d8c7" />
              <rect x="-15" y={-train} width="30" height={train} fill="#579afa" />
              <text y={-h - 12} fontSize="18">
                {m.length}
              </text>
              <text y="30" fontSize="17" fill="#acc9e3">
                {i + 1}月
              </text>
            </g>
          );
        })}
        <text x="44" y="870" fontSize="28" fontWeight="bold">
          常去城市
        </text>
        {top.map(([name, n], i) => (
          <g key={name} transform={"translate(44 " + (922 + i * 44) + ")"} fontSize="21">
            <text fill="#73baff">0{i + 1}</text>
            <text x="51">{name}</text>
            <rect x="250" y="-11" width={(290 * n) / top[0][1]} height="8" rx="4" fill="#4594eb" />
            <text x="628" textAnchor="end">
              {n} 趟
            </text>
          </g>
        ))}
        {!top.length && (
          <text x="44" y="940">
            暂无可识别的城市
          </text>
        )}
        <path d="M44 1137H676" stroke="#305070" />
        <text x="44" y="1176" fontSize="18" fill="#93b3d2">
          个人行程档案　·　按出发日期统计
        </text>
      </svg>
    </Modal>
  );
}
