"use client";
import { useState } from "react";
import { Modal } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import type { Flight } from "./flights";

export default function AddFlight({
  airlines,
  airports,
  onSave,
}: {
  airlines: string[];
  airports: string[];
  onSave: (f: Flight) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/flights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, km: values.km ? Number(values.km) : undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message);
        return;
      }
      onSave(data);
      setOpen(false);
    } catch {
      setError("未能确认保存结果，请刷新后检查。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="primary-btn"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        <PlusOutlined />
        添加航班
      </button>
      <Modal
        title="添加航班"
        width={580}
        open={open}
        onCancel={() => {
          if (!busy) setOpen(false);
        }}
        destroyOnHidden
        footer={null}
      >
        <form className="edit-form flight-form" onSubmit={submit}>
          <label className="rail-field">
            <span>出发日期</span>
            <input required name="date" type="date" />
          </label>
          <label className="rail-field">
            <span>航班号</span>
            <input required name="number" placeholder="MU5714" maxLength={10} />
          </label>
          <label className="rail-field">
            <span>航空公司</span>
            <input required name="airline" list="airlines" placeholder="东方航空" maxLength={60} />
          </label>
          <label className="rail-field">
            <span>里程（公里，选填）</span>
            <input name="km" type="number" min={1} max={50000} placeholder="未填不计入里程" />
          </label>
          <label className="rail-field">
            <span>出发机场</span>
            <input required name="from" list="airports" maxLength={60} placeholder="北京大兴" />
          </label>
          <label className="rail-field">
            <span>到达机场</span>
            <input required name="to" list="airports" maxLength={60} placeholder="上海虹桥 T2" />
          </label>
          <label className="rail-field">
            <span>起飞时间</span>
            <input required name="departure" type="time" />
          </label>
          <label className="rail-field">
            <span>到达时间</span>
            <input required name="arrival" type="time" />
          </label>
          <datalist id="airlines">
            {airlines.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
          <datalist id="airports">
            {Array.from(new Set(airports)).map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
          <p>机场名请带上城市，方便地图定位。起降时间请使用同一时区，到达早于起飞时按次日计算。</p>
          {error && <p role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="ghost-btn" disabled={busy} onClick={() => setOpen(false)}>
              取消
            </button>
            <button className="primary-btn" disabled={busy} type="submit">
              {busy ? "保存中…" : "保存航班"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
