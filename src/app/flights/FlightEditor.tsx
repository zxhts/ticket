"use client";
import { useState } from "react";
import { Modal } from "antd";
import { cabins, type FlightRecord } from "./flights";

export default function FlightEditor({
  airlines,
  airports,
  flight,
  deleting,
  onClose,
  onSave,
}: {
  airlines: string[];
  airports: string[];
  flight?: FlightRecord;
  deleting: boolean;
  onClose: () => void;
  onSave: (message: string) => void;
}) {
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
        method: deleting ? "DELETE" : flight ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: flight?.id,
          ...values,
          fare: values.fare ? Number(values.fare) : undefined,
          km: values.km ? Number(values.km) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message);
        return;
      }
      onSave((deleting ? flight?.number : data.number) + (deleting ? " 已删除" : " 已保存"));
    } catch {
      setError("未能确认保存结果，请刷新后检查。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={deleting ? "删除航班" : flight ? "编辑航班" : "添加航班"}
      width={580}
      open
      onCancel={() => {
        if (!busy) onClose();
      }}
      destroyOnHidden
      footer={null}
    >
      <form className="edit-form flight-form" onSubmit={submit}>
        {deleting && flight ? (
          <p>
            确定删除 {flight.date} 的 {flight.number}（{flight.from} → {flight.to}）吗？删除后无法撤销。
            {flight.id.startsWith("import-") && " 原始数据只有汇总值，删除后将按剩余航班的起降时间和已填里程重新统计。"}
          </p>
        ) : (
          <>
            <label className="rail-field">
              <span>出发日期</span>
              <input required name="date" defaultValue={flight?.date} type="date" />
            </label>
            <label className="rail-field">
              <span>航班号</span>
              <input required name="number" defaultValue={flight?.number} placeholder="MU5714" maxLength={10} />
            </label>
            <label className="rail-field">
              <span>航空公司</span>
              <input
                required
                name="airline"
                defaultValue={flight?.airline}
                list="airlines"
                placeholder="东方航空"
                maxLength={60}
              />
            </label>
            <label className="rail-field">
              <span>里程（公里，选填）</span>
              <input
                name="km"
                defaultValue={flight?.km}
                type="number"
                min={1}
                max={50000}
                placeholder="未填不计入里程"
              />
            </label>
            <label className="rail-field">
              <span>出发机场</span>
              <input
                required
                name="from"
                defaultValue={flight?.from}
                list="airports"
                maxLength={60}
                placeholder="北京大兴"
              />
            </label>
            <label className="rail-field">
              <span>到达机场</span>
              <input
                required
                name="to"
                defaultValue={flight?.to}
                list="airports"
                maxLength={60}
                placeholder="上海虹桥 T2"
              />
            </label>
            <label className="rail-field">
              <span>起飞时间</span>
              <input required name="departure" defaultValue={flight?.departure} type="time" />
            </label>
            <label className="rail-field">
              <span>到达时间</span>
              <input required name="arrival" defaultValue={flight?.arrival} type="time" />
            </label>
            <label className="rail-field">
              <span>票价（元，选填）</span>
              <input
                type="number"
                step="0.01"
                min="0"
                max="99999999.99"
                name="fare"
                defaultValue={flight?.fare}
                placeholder="如 860.00"
              />
            </label>
            <label className="rail-field">
              <span>舱位</span>
              <select name="cabin" defaultValue={flight?.cabin ?? ""}>
                <option value="">未填写</option>
                {cabins.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label className="rail-field">
              <span>座位号（选填）</span>
              <input name="seat" defaultValue={flight?.seat} maxLength={8} placeholder="如 12A" />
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
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="ghost-btn" disabled={busy} onClick={() => onClose()}>
            取消
          </button>
          <button className={deleting ? "flight-danger" : "primary-btn"} disabled={busy} type="submit">
            {busy ? "处理中…" : deleting ? "确认删除" : "保存航班"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
