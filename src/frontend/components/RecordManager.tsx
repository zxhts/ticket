"use client";

import { DeleteOutlined, EditOutlined, PlusOutlined, ImportOutlined, CalendarOutlined } from "@ant-design/icons";
import { DatePicker, Modal } from "antd";
import { TripFilters, useTripFilters, matchesTrip } from "./TripFilters";
import TicketPreview from "./TicketPreview";
import dayjs from "dayjs";
import React from "react";
import type { DraftRecord, ImportResult, SeatType, TravelRecord } from "@/src/backend/types/travel";
import { fmtMoney, seatOptions } from "@/src/frontend/utils/travel";

type Props = {
  initialRecords: TravelRecord[];
};

export default function RecordManager({ initialRecords }: Props) {
  const [modal, contextHolder] = Modal.useModal();
  const [records, setRecords] = React.useState(initialRecords);
  const [draft, setDraft] = React.useState<DraftRecord>({
    date: "",
    train: "",
    from: "",
    to: "",
    seat: "二等座",
    seatNo: "",
    fare: "",
    remark: "",
  });
  const [editingRecord, setEditingRecord] = React.useState<TravelRecord | null>(null);
  const [editDraft, setEditDraft] = React.useState<DraftRecord>(createEmptyDraft());
  const [importText, setImportText] = React.useState("");
  const [importResult, setImportResult] = React.useState<ImportResult | null>(null);

  const sortedRecords = React.useMemo(() => [...records].sort((a, b) => b.date.localeCompare(a.date)), [records]);
  const search = useTripFilters();
  const visible = React.useMemo(
    () => sortedRecords.filter((r) => matchesTrip(r, search.filters)),
    [sortedRecords, search.filters],
  );
  const yearlyGroups = React.useMemo(() => groupRecordsByYear(visible), [visible]);
  const serials = React.useMemo(
    () => new Map(sortedRecords.map((r, i) => [r.id, String(sortedRecords.length - i).padStart(2, "0")])),
    [sortedRecords],
  );

  function updateDraft<K extends keyof DraftRecord>(key: K, value: DraftRecord[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function updateEditDraft<K extends keyof DraftRecord>(key: K, value: DraftRecord[K]) {
    setEditDraft((current) => ({ ...current, [key]: value }));
  }

  async function refreshRecords() {
    const nextRecords = await fetchJson<TravelRecord[]>("/api/records");
    setRecords(nextRecords);
  }

  async function addRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextRecord = getDraftPayload(draft);
    modal.confirm({
      title: "确认添加这条记录？",
      content: <TripSummary record={nextRecord} />,
      okText: "确认添加",
      cancelText: "取消",
      async onOk() {
        await createRecord(nextRecord);
      },
    });
  }

  async function createRecord(record: Omit<TravelRecord, "id">) {
    await fetchJson<TravelRecord>("/api/records", {
      method: "POST",
      body: JSON.stringify(record),
    });
    resetDraft();
    await refreshRecords();
  }

  function confirmDeleteRecord(record: TravelRecord) {
    modal.confirm({
      title: "确认删除这条记录？",
      content: <TripSummary record={record} />,
      okText: "确认删除",
      okButtonProps: { danger: true },
      cancelText: "取消",
      async onOk() {
        await deleteRecord(record.id);
      },
    });
  }

  async function deleteRecord(id: string) {
    await fetchJson<{ deleted: number }>(`/api/records/${id}`, { method: "DELETE" });
    await refreshRecords();
  }

  function openEditRecord(record: TravelRecord) {
    setEditingRecord(record);
    setEditDraft(recordToDraft(record));
  }

  function closeEditRecord() {
    setEditingRecord(null);
    setEditDraft(createEmptyDraft());
  }

  function confirmUpdateRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingRecord) return;
    const nextRecord = getDraftPayload(editDraft);
    modal.confirm({
      title: "确认保存这条记录？",
      content: <TripSummary record={nextRecord} />,
      okText: "确认保存",
      cancelText: "取消",
      async onOk() {
        await updateRecord(editingRecord.id, nextRecord);
      },
    });
  }

  async function updateRecord(id: string, record: Omit<TravelRecord, "id">) {
    await fetchJson<TravelRecord>(`/api/records/${id}`, {
      method: "PATCH",
      body: JSON.stringify(record),
    });
    closeEditRecord();
    await refreshRecords();
  }

  async function importRecords() {
    const result = await fetchJson<ImportResult>("/api/records/import", {
      method: "POST",
      body: JSON.stringify({ text: importText }),
    });
    setImportResult(result);
    if (result.added > 0) {
      setImportText("");
      await refreshRecords();
    }
  }

  function resetDraft() {
    setDraft({
      date: "",
      train: "",
      from: "",
      to: "",
      seat: "二等座",
      seatNo: "",
      fare: "",
      remark: "",
    });
  }

  return (
    <div data-jump="行程管理" className="records-grid">
      {contextHolder}
      <TripFilters {...search} years={Array.from(new Set(sortedRecords.map((r) => r.date.slice(0, 4))))} />
      <section className="panel records-panel">
        <div className="panel-head">
          <div>
            <h2>新增行程</h2>
          </div>
        </div>

        <form className="entry-form" onSubmit={addRecord}>
          <RecordFields draft={draft} onChange={updateDraft} />
          <button className="primary-btn" type="submit">
            <PlusOutlined />
            添加记录
          </button>
        </form>

        <section className="import-box">
          <div className="import-head">
            <div>
              <h3>批量导入</h3>
              <p>从语雀复制表格或多行文本粘贴到这里</p>
            </div>
            <button className="ghost-btn" type="button" onClick={importRecords} disabled={!importText.trim()}>
              <ImportOutlined />
              导入
            </button>
          </div>
          <textarea
            aria-label="批量导入行程"
            value={importText}
            onChange={(event) => setImportText(event.target.value)}
            placeholder="支持：出发时间 车次 出发站 到达站 席别 座位号 票价 备注"
          />
          {importResult && (
            <p className="import-result">
              已导入 {importResult.added} 条，跳过 {importResult.skipped} 行
            </p>
          )}
        </section>
      </section>

      <section className="panel list-panel">
        <div className="panel-head">
          <div>
            <h2>行程记录</h2>
          </div>
          <div className="chip">
            {visible.length} / {sortedRecords.length} 条记录
          </div>
        </div>
        <div className="yearly-record-list">
          {!visible.length && <p className="empty-search">没有匹配的行程</p>}
          {yearlyGroups.map((group) => (
            <section className="year-group" key={group.year}>
              <div className="year-summary">
                <div>
                  <h3>
                    <CalendarOutlined /> {group.year} 年
                  </h3>
                  <p>{group.records.length} 次出行</p>
                </div>
                <strong>{fmtMoney(group.totalFare)}</strong>
              </div>
              <div className="record-list">
                {group.records.map((record) => (
                  <article className="record" key={record.id}>
                    <div>
                      <strong>
                        {record.from} → {record.to}
                      </strong>
                      <div className="meta">{getRecordMeta(record)}</div>
                    </div>
                    <div className="price">{fmtMoney(record.fare)}</div>
                    <button
                      className="edit-btn"
                      type="button"
                      aria-label={`编辑 ${record.train}`}
                      onClick={() => openEditRecord(record)}
                    >
                      <EditOutlined />
                      编辑
                    </button>
                    <button
                      className="delete-btn"
                      type="button"
                      aria-label={`删除 ${record.train}`}
                      onClick={() => confirmDeleteRecord(record)}
                    >
                      <DeleteOutlined />
                    </button>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>

      <Modal
        title="编辑行程"
        width={580}
        open={Boolean(editingRecord)}
        onCancel={closeEditRecord}
        footer={null}
        destroyOnHidden
      >
        <form className="edit-form" onSubmit={confirmUpdateRecord}>
          <RecordFields editing draft={editDraft} onChange={updateEditDraft} />
          <div className="modal-actions">
            <button className="ghost-btn" type="button" onClick={closeEditRecord}>
              取消
            </button>
            <button className="primary-btn" type="submit">
              保存修改
            </button>
          </div>
        </form>
      </Modal>

      <section data-jump="车票预览" className="panel ticket-panel tickets-wide">
        <div className="panel-head">
          <div>
            <h2>车票预览</h2>
          </div>
          <div className="chip">最新在前 · 倒序编号</div>
        </div>
        <TicketGrid records={visible} serials={serials} />
      </section>
    </div>
  );
}

function TripSummary({ record }: { record: Omit<TravelRecord, "id"> }) {
  return (
    <div>
      <span className="confirm-route">
        {record.from} → {record.to}
      </span>
      {record.date} · {record.train}
    </div>
  );
}

function RecordFields({
  editing = false,
  draft,
  onChange,
}: {
  draft: DraftRecord;
  editing?: boolean;
  onChange: <K extends keyof DraftRecord>(key: K, value: DraftRecord[K]) => void;
}) {
  return (
    <>
      <label className="rail-field">
        <span>出发时间</span>{" "}
        <DatePicker
          className="travel-date-picker"
          value={draft.date ? dayjs(draft.date) : null}
          onChange={(_, dateString) => onChange("date", Array.isArray(dateString) ? dateString[0] : dateString)}
          format="YYYY-MM-DD HH:mm"
          showTime={{ format: "HH:mm" }}
          placeholder="请选择出发时间"
          required
          allowClear
          inputReadOnly
          classNames={{ popup: { root: "travel-date-popup" } }}
        />
      </label>
      <label className="rail-field">
        <span>车次</span>{" "}
        <input
          aria-label={(editing ? "编辑" : "") + "车次"}
          type="text"
          required
          placeholder="车次"
          value={draft.train}
          onChange={(event) => onChange("train", event.target.value)}
        />
      </label>
      <label className="rail-field">
        <span>出发站</span>{" "}
        <input
          aria-label={(editing ? "编辑" : "") + "出发站"}
          type="text"
          required
          placeholder="出发站"
          value={draft.from}
          onChange={(event) => onChange("from", event.target.value)}
        />
      </label>
      <label className="rail-field">
        <span>到达站</span>{" "}
        <input
          aria-label={(editing ? "编辑" : "") + "到达站"}
          type="text"
          required
          placeholder="到达站"
          value={draft.to}
          onChange={(event) => onChange("to", event.target.value)}
        />
      </label>
      <label className="rail-field">
        <span>席别</span>{" "}
        <select
          aria-label={(editing ? "编辑" : "") + "席别"}
          value={draft.seat}
          onChange={(event) => onChange("seat", event.target.value as SeatType)}
        >
          {seatOptions.map((seat) => (
            <option key={seat}>{seat}</option>
          ))}
        </select>
      </label>
      <label className="rail-field">
        <span>座位号</span>{" "}
        <input
          aria-label={(editing ? "编辑" : "") + "座位号"}
          type="text"
          placeholder="座位号"
          value={draft.seatNo}
          onChange={(event) => onChange("seatNo", event.target.value)}
        />
      </label>
      <label className="rail-field">
        <span>票价（元）</span>{" "}
        <input
          aria-label={(editing ? "编辑" : "") + "票价"}
          type="number"
          min="0"
          step="0.5"
          required
          placeholder="票价"
          value={draft.fare}
          onChange={(event) => onChange("fare", event.target.value)}
          onBlur={() => {
            if (!draft.fare) return;
            const fare = Number(draft.fare);
            if (!Number.isNaN(fare)) onChange("fare", fare.toFixed(1));
          }}
        />
      </label>
      <label className="rail-field">
        <span>备注</span>{" "}
        <textarea
          rows={1}
          aria-label={(editing ? "编辑" : "") + "备注"}
          placeholder="备注"
          value={draft.remark}
          onChange={(event) => onChange("remark", event.target.value)}
        />
      </label>
    </>
  );
}

const TicketGrid = React.memo(function TicketGrid({
  records,
  serials,
}: {
  records: TravelRecord[];
  serials: Map<string, string>;
}) {
  return (
    <div className="ticket-grid">
      {records.map((record) => (
        <article className="ticket" key={record.id}>
          <div className="ticket-top">
            <div>
              <p className="ticket-label">铁路电子客票</p>
              <h3 className="ticket-route">
                {record.from} - {record.to}
              </h3>
            </div>
            <div className="ticket-no">NO. {serials.get(record.id)!}</div>
          </div>
          <div className="ticket-body">
            <TicketMeta label="出发时间" value={record.date} />
            <TicketMeta label="车次" value={record.train} />
            <TicketMeta label="席别" value={record.seat} />
            <TicketMeta label="座位号" value={record.seatNo || "-"} />
            <TicketMeta label="票价" value={fmtMoney(record.fare)} />
          </div>
          <div className="ticket-footer">
            <div>
              <span className="label">出发</span>
              <strong>{record.from}</strong>
            </div>
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#79baff"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <rect x="5" y="2" width="14" height="16" rx="4" />
              <path d="M5 11h14M12 3v8M8 18l-3 4m11-4 3 4M8 15h2m4 0h2" />
            </svg>
            <div>
              <span className="label">到达</span>
              <strong>{record.to}</strong>
            </div>
          </div>
          <TicketPreview
            pass={{
              code: record.train,
              serial: serials.get(record.id)!,
              date: record.date,
              from: record.from,
              to: record.to,
              seat: record.seatNo || "—",
              category: record.seat,
              fare: fmtMoney(record.fare),
            }}
          />
        </article>
      ))}
    </div>
  );
});

function getRecordMeta(record: TravelRecord) {
  return [record.date, record.train, record.seat, record.seatNo, record.remark].filter(Boolean).join(" · ");
}

function getDraftPayload(draft: DraftRecord): Omit<TravelRecord, "id"> {
  return {
    date: draft.date,
    train: draft.train.trim().toUpperCase(),
    from: draft.from.trim(),
    to: draft.to.trim(),
    seat: draft.seat,
    seatNo: draft.seatNo.trim(),
    fare: Number(Number(draft.fare).toFixed(1)),
    remark: draft.remark.trim(),
  };
}

function createEmptyDraft(): DraftRecord {
  return {
    date: "",
    train: "",
    from: "",
    to: "",
    seat: "二等座",
    seatNo: "",
    fare: "",
    remark: "",
  };
}

function recordToDraft(record: TravelRecord): DraftRecord {
  return {
    date: record.date,
    train: record.train,
    from: record.from,
    to: record.to,
    seat: record.seat,
    seatNo: record.seatNo || "",
    fare: record.fare.toFixed(1),
    remark: record.remark || "",
  };
}

function groupRecordsByYear(records: TravelRecord[]) {
  const groups = records.reduce<Record<string, TravelRecord[]>>((acc, record) => {
    const year = record.date.slice(0, 4);
    acc[year] = acc[year] || [];
    acc[year].push(record);
    return acc;
  }, {});

  return Object.entries(groups)
    .sort(([yearA], [yearB]) => yearB.localeCompare(yearA))
    .map(([year, yearRecords]) => ({
      year,
      records: yearRecords,
      totalFare: yearRecords.reduce((sum, record) => sum + record.fare, 0),
    }));
}

function TicketMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="ticket-meta">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

async function fetchJson<T>(url: string, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...init?.headers,
    },
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as T;
}
