"use client";
import { useRef, useState } from "react";
import { Modal } from "antd";
import { DownloadOutlined, ExpandOutlined } from "@ant-design/icons";

type Pass = {
  code: string;
  serial: string;
  from: string;
  to: string;
  date: string;
  carrier?: string;
  arrival?: string;
  seat: string;
  category: string;
  fare: string;
};

export default function TicketPreview({ pass }: { pass: Pass }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const air = !!pass.carrier;
  const color = air ? "#49dfcf" : "#76baff";
  async function save() {
    const data = new XMLSerializer().serializeToString(svg.current!);
    const url = URL.createObjectURL(new Blob([data], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1800;
      canvas.height = 1050;
      canvas.getContext("2d")!.drawImage(image, 0, 0, 1800, 1050);
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = pass.date.slice(0, 10) + "-" + pass.code + ".png";
      link.click();
    } catch {
      setError(true);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const fit = (value: string, max: number) =>
    Array.from(value).length > max ? { lengthAdjust: "spacingAndGlyphs" as const, textLength: max * 24 } : {};
  return (
    <>
      <button
        type="button"
        className="pass-open"
        aria-label={"预览并保存 " + pass.code}
        onClick={() => {
          setOpen(true);
          setError(false);
        }}
      >
        <ExpandOutlined /> 预览
      </button>
      {open && (
        <Modal
          open
          title={air ? "登机牌预览" : "车票预览"}
          width={800}
          onCancel={() => setOpen(false)}
          footer={
            <button className="primary-btn" onClick={save}>
              <DownloadOutlined /> 保存图片
            </button>
          }
        >
          <svg
            ref={svg}
            xmlns="http://www.w3.org/2000/svg"
            width="840"
            height="490"
            viewBox="0 0 840 490"
            style={{ width: "100%", height: "auto" }}
            fontFamily="Arial, PingFang SC, sans-serif"
            fill="#eef6ff"
          >
            <defs>
              <linearGradient id="pass-bg" x2="1" y2="1">
                <stop stopColor={air ? "#104753" : "#193f70"} />
                <stop offset="1" stopColor="#091428" />
              </linearGradient>
            </defs>
            <rect width="840" height="490" fill="#081223" />
            <rect
              x="12"
              y="12"
              width="816"
              height="466"
              rx="24"
              fill="url(#pass-bg)"
              stroke={color}
              strokeOpacity=".42"
            />
            <g fill={color} fontSize="20">
              <text x="48" y="64" {...fit(pass.carrier || "", 16)}>
                {air ? pass.carrier + "  ·  BOARDING PASS" : "铁路电子客票  ·  RAIL TICKET"}
              </text>
              <text x="790" y="64" textAnchor="end">
                NO. {pass.serial}
              </text>
            </g>
            <g fontSize="34" fontWeight="bold">
              <text x="48" y="143" {...fit(pass.from, 8)}>
                {pass.from}
              </text>
              <text x="792" y="143" textAnchor="end" {...fit(pass.to, 8)}>
                {pass.to}
              </text>
            </g>
            <text x="420" y="135" textAnchor="middle" fontSize="26" fill={color}>
              {pass.code}
            </text>
            <path stroke={color} strokeWidth="2" d="M340 155h160l-10 -7" fill="none" />
            <text x="48" y="201" fontSize="23" fill="#bad3ee">
              {air ? "起飞" : "出发"}　{pass.date}
            </text>
            {air && (
              <text x="792" y="201" fontSize="23" textAnchor="end" fill="#bad3ee">
                到达　{pass.arrival}
              </text>
            )}
            <path d="M20 249H820" stroke="#759bc3" strokeDasharray="7 6" />
            <circle cx="12" cy="249" r="16" fill="#081223" />
            <circle cx="828" cy="249" r="16" fill="#081223" />
            {[
              [air ? "舱位" : "席别", pass.category],
              ["座位号", pass.seat],
              ["票价", pass.fare],
            ].map(([name, value], i) => (
              <g key={name} transform={"translate(" + [48, 265, 575][i] + " 0)"}>
                <text y="309" fontSize="19" fill="#9bbbd8">
                  {name}
                </text>
                <text y="355" fontSize="25" fill={i === 2 ? "#ffbe79" : "#eef6ff"} {...fit(value, 9)}>
                  {value}
                </text>
              </g>
            ))}
            <text x="48" y="433" fontSize="18" fill="#9cb6d1">
              个人行程档案　·　仅作纪念
            </text>
            <path d="M532 424H792" stroke={color} strokeWidth="32" strokeDasharray="2 5 6 3 2 4 4 7 1 4" />
          </svg>
          {error && <p role="alert">图片生成失败，请重试。</p>}
        </Modal>
      )}
    </>
  );
}
