"use client";

import { MapSize } from "./ViewTools";
import { chartTooltip, chartTheme, palette } from "../utils/chartTheme";
import { bindChartViewport } from "../utils/chartViewport";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftOutlined, AimOutlined, MinusOutlined, PlusOutlined } from "@ant-design/icons";
import * as echarts from "echarts/core";
import { LinesChart, ScatterChart } from "echarts/charts";
import { GeoComponent, TooltipComponent } from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import { airportAreas, centers, districts, railwayPoints } from "../utils/routePoints";
import SouthChinaSeaInset from "./SouthChinaSeaInset";
import StationLabels from "./StationLabels";
import { stationCityMap } from "../utils/stationCities";

echarts.use([LinesChart, ScatterChart, GeoComponent, TooltipComponent, SVGRenderer]);

type Trip = {
  date: string;
  departure?: string;
  number?: string;
  train?: string;
  from: string;
  to: string;
  fromPoint?: Point;
  toPoint?: Point;
};
type Mode = "train" | "flight";
type Point = [number, number];
type Route = { name: string; coords: [Point, Point]; count: number };

function collectRoutes(records: Trip[], mode: Mode) {
  const groups = new Map<string, Route>();
  const steps: { date: string; code: string; name: string }[] = [];
  const missing = new Set<string>();
  function location(name: string) {
    if (mode === "train" && Object.hasOwn(railwayPoints, name)) return railwayPoints[name];
    const area = mode === "flight" ? airportAreas[name] : (districts[name] ?? stationCityMap[name] ?? name);
    const point = Object.hasOwn(centers, area) ? centers[area] : undefined;
    if (!point) missing.add(name);
    return point;
  }
  for (const trip of records) {
    const clean = (s: string) => (mode === "flight" ? s.replace(/ T\d+$/, "") : s.trim());
    const from = clean(trip.from),
      to = clean(trip.to);
    const a = trip.fromPoint ?? location(from),
      b = trip.toPoint ?? location(to);
    if (!a || !b) continue;
    const name = from + " → " + to;
    steps.push({
      date: trip.date + (trip.departure ? " " + trip.departure : ""),
      code: trip.number ?? trip.train ?? "",
      name,
    });
    const prior = groups.get(name);
    if (prior) prior.count++;
    else groups.set(name, { name, coords: [a, b], count: 1 });
  }
  return {
    steps: steps.sort((a, b) => a.date.localeCompare(b.date)),
    routes: Array.from(groups.values()).sort((a, b) => b.count - a.count),
    missing: [...missing],
  };
}

function getStops(displayed: Route[]) {
  const stops = new Map<string, Point>();
  for (const route of displayed) route.name.split(" → ").forEach((name, i) => stops.set(name, route.coords[i]));
  return Array.from(stops, ([name, value]) => ({ name, value }));
}

function makeOption(routes: Route[], mode: Mode, selected?: Route, beijing = false): echarts.EChartsCoreOption {
  const air = mode === "flight";
  const color = air ? palette.teal : palette.blue;
  const displayed = selected ? [selected] : routes;
  const stops = getStops(displayed);
  // Let the geographic bounds center the full map, including the southern islands.
  const overview = !selected && !beijing;
  let center: Point | undefined;
  let zoom = 1;
  if (beijing) {
    center = [116.48, 39.84];
    zoom = 56;
  } else if (selected) {
    const [a, b] = selected.coords;
    center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    zoom = Math.min(55, 35 / Math.max(Math.abs(a[1] - b[1]), Math.abs(a[0] - b[0])));
  }
  const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return {
    animation: false,
    tooltip: {
      trigger: "item",
      ...chartTooltip,
      renderMode: "richText",
      formatter: (p: { name: string }) => p.name,
    },
    geo: {
      map: "journey-mainland",
      roam: true,
      scaleLimit: { min: 0.8, max: 80 },
      center,
      zoom,
      ...(overview
        ? { left: "4%", right: "4%", top: "5%", bottom: "5%", preserveAspect: "contain" }
        : { layoutCenter: ["50%", "50%"], layoutSize: "112%" }),
      aspectScale: 0.82,
      itemStyle: { areaColor: "#162f4e", borderColor: "#4677a6", borderWidth: 1 },
      emphasis: { disabled: true },
      select: { disabled: true },
      silent: false,
      tooltip: { show: false },
    },
    series: [
      {
        type: "lines",
        coordinateSystem: "geo",
        zlevel: 1,
        data: displayed.map((r) => ({
          name: r.name + " · " + r.count + " 次",
          coords: r.coords,
          lineStyle: { width: selected ? 3 : air ? 2 : 1 + Math.log2(r.count) * 0.6 },
        })),
        lineStyle: {
          color,
          opacity: selected ? 0.95 : air ? 0.84 : 0.62,
          curveness: air ? 0.23 : 0.085,
          cap: "round",
        },
        emphasis: { lineStyle: { color: "#ffce78", opacity: 1, width: 4 } },
        effect: {
          show: animate,
          period: air ? 7 : 5,
          trailLength: 0,
          symbol: air
            ? "path://M0 -15 L3 -5 L14 3 L14 5 L3 2 L2 10 L6 14 L6 15 L0 13 L-6 15 L-6 14 L-2 10 L-3 2 L-14 5 L-14 3 L-3 -5 Z"
            : "circle",
          symbolSize: air ? 14 : selected ? 6 : 3,
          color: "#e5ffff",
        },
      },
      {
        type: "scatter",
        coordinateSystem: "geo",
        zlevel: 2,
        symbolSize: selected ? 9 : 6,
        data: stops,
        itemStyle: {
          color: "#e9ffff",
          borderColor: color,
          borderWidth: 1.6,
          opacity: 1,
        },
        label: { show: false },
      },
    ],
  };
}

export default function JourneyMap({ records, mode }: { records: Trip[]; mode: Mode }) {
  const { routes, missing, steps } = useMemo(() => collectRoutes(records, mode), [records, mode]);

  const [cursor, setCursor] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const replay = cursor >= 0;
  const current = steps[cursor];
  const played = useMemo(() => {
    if (!current) return routes;
    const counts = new Map<string, number>();
    for (const step of steps.slice(0, cursor + 1)) counts.set(step.name, (counts.get(step.name) ?? 0) + 1);
    return routes
      .filter((r) => counts.has(r.name))
      .map((r) => ({ ...r, count: counts.get(r.name)! }))
      .sort((a, b) => Number(a.name === current.name) - Number(b.name === current.name));
  }, [current, cursor, steps, routes]);
  function stop() {
    setPlaying(false);
    setCursor(-1);
  }
  const [focus, setFocus] = useState("");
  const [status, setStatus] = useState("加载地图中…");
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const [view, setView] = useState<"routes" | "beijing">("routes");
  const selected = routes.find((r) => r.name === focus);
  const stops = useMemo(() => getStops(selected ? [selected] : played), [selected, played]);
  const hasBeijing =
    mode === "train" && routes.some((r) => r.name.split(" → ").some((n) => stationCityMap[n] === "北京"));
  useEffect(() => {
    const el = box.current!;
    const controller = new AbortController();
    let unbind: (() => void) | undefined;
    fetch("/maps/china-mainland.json", { signal: controller.signal })
      .then((r) => r.json())
      .then((geo) => {
        if (controller.signal.aborted) return;
        if (!echarts.getMap("journey-mainland")) echarts.registerMap("journey-mainland", geo);
        const instance = echarts.init(el, chartTheme, { renderer: "svg" });
        chart.current = instance;
        instance.on("click", (p) => {
          if (p.seriesType === "lines") {
            stop();
            setView("routes");
            setFocus(p.name.split(" · ")[0]);
          }
        });
        unbind = bindChartViewport(instance, true);
        setStatus("");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("地图加载失败，请刷新页面");
      });
    return () => {
      controller.abort();
      unbind?.();
      chart.current?.dispose();
      chart.current = null;
    };
  }, []);
  useEffect(() => {
    if (!playing) return;
    if (cursor >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    let timer: number | undefined;
    let visible = false;
    function schedule() {
      window.clearTimeout(timer);
      if (visible && !document.hidden)
        timer = window.setTimeout(() => setCursor((i) => (i < 0 ? -1 : i + 1)), 1400 / speed);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    observer.observe(box.current!);
    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("scroll", schedule);
    };
  }, [playing, cursor, speed, steps.length]);
  useEffect(() => {
    if (!status) chart.current?.setOption(makeOption(routes, mode, selected, view === "beijing"), true);
  }, [routes, mode, selected, status, view, replay]);
  useEffect(() => {
    if (status || !current) return;
    // Update only the route and stop layers, retaining the current map zoom.
    chart.current?.setOption({
      series: [
        {
          effect: { show: false },
          data: played.map((r) => ({
            name: r.name + " · " + r.count + " 次",
            coords: r.coords,
            lineStyle:
              r.name === current.name
                ? { color: "#ffbf68", width: 3.5, opacity: 1 }
                : {
                    color: mode === "flight" ? palette.teal : palette.blue,
                    width: 1 + Math.log2(r.count) * 0.55,
                    opacity: 0.54,
                  },
          })),
        },
        { data: stops },
      ],
    });
  }, [status, played, current, mode, stops]);
  useEffect(() => {
    if (!selected && !replay) return;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector(".ant-modal-wrap:not([style*='display: none'])")) {
        stop();
        setFocus("");
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [selected, replay]);
  function zoom(factor: number) {
    const c = chart.current;
    if (c)
      c.dispatchAction({
        type: "geoRoam",
        geoIndex: 0,
        zoom: factor,
        originX: c.getWidth() / 2,
        originY: c.getHeight() / 2,
      });
  }
  function reset() {
    stop();
    setView("routes");
    setFocus("");
    chart.current?.setOption(makeOption(routes, mode), true);
  }
  return (
    <section data-jump={mode === "flight" ? "飞行航线图" : "铁路轨迹图"} className="panel dashboard-wide journey-map">
      <div className="chart-head">
        <h3>{mode === "flight" ? "飞行航线图" : "铁路轨迹图"}</h3>
        <span>
          {routes.reduce((n, r) => n + r.count, 0)} 次行程 · {routes.length} 条单向线路
        </span>
      </div>
      {!status && steps.length > 0 && (
        <div className="replay-controls">
          <button
            onClick={() => {
              if (playing) {
                setPlaying(false);
                return;
              }
              setView("routes");
              setFocus("");
              if (!replay || cursor === steps.length - 1) setCursor(0);
              setPlaying(true);
            }}
          >
            {playing ? "暂停" : !replay ? "轨迹回放" : cursor === steps.length - 1 ? "重新播放" : "继续播放"}
          </button>
          <input
            aria-label="回放进度"
            type="range"
            min={1}
            max={steps.length}
            value={cursor + 1 || 1}
            onChange={(e) => {
              setView("routes");
              setFocus("");
              setPlaying(false);
              setCursor(Number(e.target.value) - 1);
            }}
          />
          <select aria-label="回放速度" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {[1, 2, 4, 8].map((x) => (
              <option key={x} value={x}>
                {x}×
              </option>
            ))}
          </select>
          {replay && <button onClick={reset}>退出回放</button>}
          <span>
            {current
              ? cursor + 1 + " / " + steps.length + "　" + current.date + "　" + current.code + "　" + current.name
              : "按出发时间回放 · 拖动查看行程"}
          </span>
        </div>
      )}
      <div className="journey-layout">
        <div className="travel-map-stage">
          <div className="journey-canvas" ref={box} />
          {!status && !selected && view === "routes" && <SouthChinaSeaInset />}
          {!status && chart.current && (
            <StationLabels chart={chart.current} stops={stops} single={!!selected} airports={mode === "flight"} />
          )}
          {(status || !routes.length) && <div className="journey-status">{status || "暂无可显示的轨迹"}</div>}
          {selected && (
            <button type="button" className="route-return" onClick={reset} title="返回全部线路（Esc）">
              <ArrowLeftOutlined /> 返回全部线路
            </button>
          )}
          <div className="map-controls">
            {hasBeijing && (
              <button
                className="beijing-view"
                onClick={() => {
                  stop();
                  setFocus("");
                  setView("beijing");
                  if (view === "beijing") chart.current?.setOption(makeOption(routes, mode, undefined, true), true);
                }}
              >
                北京各站
              </button>
            )}
            <button aria-label="放大轨迹" onClick={() => zoom(1.45)}>
              <PlusOutlined />
            </button>
            <button aria-label="缩小轨迹" onClick={() => zoom(1 / 1.45)}>
              <MinusOutlined />
            </button>
            <button aria-label="恢复全部轨迹" title="恢复全部轨迹" onClick={reset}>
              <AimOutlined />
            </button>
            <MapSize />
          </div>
        </div>
        <div className="journey-side">
          <button className="journey-all" onClick={reset}>
            全部线路 <span>{selected ? "取消聚焦" : "按次数排序"}</span>
          </button>
          <div className="journey-list">
            {routes.map((r) => (
              <button
                key={r.name}
                aria-pressed={r === selected || current?.name === r.name}
                onClick={() => {
                  stop();
                  setView("routes");
                  setFocus(r === selected ? "" : r.name);
                }}
              >
                {r.name}
                <b>{r.count} 次</b>
              </button>
            ))}
          </div>
        </div>
      </div>
      <p>
        {mode === "train" ? "放大查看站名。部分车站采用所在城市或区县中心定位。" : "按起终点所在城市或区县中心连线。"}
        线路仅示意出行方向。点击线路单独查看，按住 Ctrl 或 ⌘ 滚轮缩放。
      </p>
      {missing.length > 0 && <p>未定位的地点：{missing.join("、")}</p>}
    </section>
  );
}
