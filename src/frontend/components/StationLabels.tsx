import { useEffect, useState } from "react";
import type { ECharts } from "echarts/core";
import { stationCityMap } from "../utils/stationCities";

type Stop = { name: string; value: number[] };
type Label = { name: string; x: number; y: number; left: number; top: number; width: number };
const height = 21;

// Place labels in screen space so that nearby stations can keep their geographic positions.
function layout(chart: ECharts, stops: Stop[], single: boolean, airports: boolean) {
  const w = chart.getWidth(),
    h = chart.getHeight();
  const project = (p: number[]) => chart.convertToPixel({ geoIndex: 0 }, p) as number[];
  const detailed = airports || single || project([117, 40])[0] - project([116, 40])[0] >= 65;
  const visible = stops
    .map(({ name, value }) => {
      const [x, y] = project(value);
      return {
        name: detailed ? (!airports && name === "北京" ? "北京站" : name) : (stationCityMap[name] ?? name),
        x,
        y,
      };
    })
    .filter((p) => p.x >= 0 && p.x < w && p.y >= 0 && p.y < h);
  const canvas = chart.getDom();
  const bounds = canvas.getBoundingClientRect();
  const obstacles = Array.from(
    canvas.parentElement?.querySelectorAll(".map-controls, .mini-map, .route-return") ?? [],
    (element) => element.getBoundingClientRect(),
  );
  const placed: Label[] = [];
  const seen = new Set<string>();
  for (const { name, x, y } of visible) {
    if (seen.has(name)) continue;
    const width = 12 * name.length + 12;
    const tryPlace = (left: number, top: number) => {
      if (left < 2 || left + width > w - 2 || top < 2 || top + height > h - 2) return false;
      if (
        obstacles.some(
          (r) =>
            left + bounds.left < r.right + 4 &&
            left + bounds.left + width > r.left - 4 &&
            top + bounds.top < r.bottom + 4 &&
            top + bounds.top + height > r.top - 4,
        )
      )
        return false;
      if (
        placed.some(
          (l) =>
            left < l.left + l.width + 3 &&
            left + width + 3 > l.left &&
            top < l.top + height + 3 &&
            top + height + 3 > l.top,
        )
      )
        return false;
      if (visible.some((p) => p.x > left - 5 && p.x < left + width + 5 && p.y > top - 5 && p.y < top + height + 5))
        return false;
      placed.push({ name, x, y, left, top, width });
      seen.add(name);
      return true;
    };
    for (let i = 0; i <= (detailed ? 8 : 2); i++) {
      const dy = Math.ceil(i / 2) * (i % 2 ? -24 : 24);
      if (
        tryPlace(x + 9, y - height / 2 + dy) ||
        tryPlace(x - width - 9, y - height / 2 + dy) ||
        tryPlace(x - width / 2, y - height - 9 + dy) ||
        tryPlace(x - width / 2, y + 9 + dy) ||
        tryPlace(x + 25, y - height / 2 + dy) ||
        tryPlace(x - width - 25, y - height / 2 + dy)
      )
        break;
    }
  }
  return placed;
}

export default function StationLabels({
  chart,
  stops,
  single,
  airports,
}: {
  chart: ECharts;
  stops: Stop[];
  single: boolean;
  airports: boolean;
}) {
  const [labels, setLabels] = useState<Label[]>([]);
  useEffect(() => {
    let frame = 0;
    function refresh() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!chart.isDisposed()) setLabels(layout(chart, stops, single, airports));
      });
    }
    chart.on("georoam", refresh);
    chart.on("updated", refresh);
    const observer = new ResizeObserver(refresh);
    observer.observe(chart.getDom());
    refresh();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      if (!chart.isDisposed()) {
        chart.off("georoam", refresh);
        chart.off("updated", refresh);
      }
    };
  }, [chart, stops, single, airports]);
  return (
    <svg className="station-labels" aria-hidden="true">
      {labels.map((l) => (
        <line
          key={l.name}
          x1={l.x}
          y1={l.y}
          x2={l.left + l.width / 2}
          y2={l.top + height / 2}
          stroke={airports ? "#69ded2" : "#92d6ff"}
        />
      ))}
      {labels.map((l) => (
        <g key={l.name} transform={`translate(${l.left},${l.top})`}>
          <rect
            width={l.width}
            height={height}
            rx="5"
            fill="#0b213b"
            fillOpacity=".94"
            stroke={airports ? "#297b7a" : "#39648b"}
          />
          <text x={l.width / 2} y="15" textAnchor="middle" fill="#d9f4ff" fontSize="12">
            {l.name}
          </text>
        </g>
      ))}
    </svg>
  );
}
