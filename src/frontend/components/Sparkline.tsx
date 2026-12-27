import React from "react";
export default function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const points = values
    .map((v, i) => [(i * 108) / Math.max(values.length - 1, 1), 36 - (32 * v) / max].join(","))
    .join(" ");
  const id = React.useId();
  if (values.length < 2) return null;
  return (
    <svg className="spark" aria-hidden="true" viewBox="0 0 108 42">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".36" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={"0,42 " + points + " 108,42"} fill={"url(#" + id + ")"} />
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
