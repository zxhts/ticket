"use client";
import { MapSize } from "./ViewTools";
import React from "react";
import { PlusOutlined, MinusOutlined, AimOutlined } from "@ant-design/icons";
import { fmtMoney } from "../utils/travel";
import type { TravelRecord } from "@/src/backend/types/travel";
import * as echarts from "echarts/core";
import type { EChartsCoreOption } from "echarts/core";
import { chartTheme, chartColors, chartTooltip, palette } from "../utils/chartTheme";
import { bindChartViewport } from "../utils/chartViewport";
import { BarChart, EffectScatterChart, LineChart, MapChart, PieChart, ScatterChart } from "echarts/charts";
import { GeoComponent, GridComponent, LegendComponent, TooltipComponent, TransformComponent } from "echarts/components";
import { LabelLayout } from "echarts/features";
import { SVGRenderer } from "echarts/renderers";
echarts.use([
  LabelLayout,
  BarChart,
  EffectScatterChart,
  LineChart,
  MapChart,
  PieChart,
  ScatterChart,
  GeoComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  TransformComponent,
  SVGRenderer,
]);

export type ChartPoint = {
  label: string;
  value: number;
};

type ChartClickParams = {
  name?: string;
  seriesName?: string;
  dataType?: string;
  dataIndex?: number;
  data?: {
    name?: string;
    value?: number;
    records?: TravelRecord[];
  };
};

const axisStyle = {
  axisLine: { lineStyle: { color: "rgba(97,163,255,0.28)" } },
  axisLabel: { color: palette.axis, fontSize: 12, margin: 10, hideOverlap: true },
  axisTick: { show: false },
};
const splitLineStyle = { lineStyle: { color: "rgba(97,163,255,0.16)", type: "dashed" } };
export function EChart({
  option,
  compact = false,
  mapChart = false,
  clickLabels,
  onChartClick,
}: {
  option: EChartsCoreOption;
  compact?: boolean;
  mapChart?: boolean;
  clickLabels?: string[];
  onChartClick?: (params: ChartClickParams) => void;
}) {
  const chartRef = React.useRef<HTMLDivElement | null>(null);
  const instanceRef = React.useRef<echarts.ECharts | null>(null);
  const clickRef = React.useRef(onChartClick);

  clickRef.current = onChartClick;

  React.useEffect(() => {
    if (!chartRef.current) return;
    const chart = echarts.init(chartRef.current, chartTheme, { renderer: "svg" });
    instanceRef.current = chart;
    if (clickLabels) {
      // Make the whole category tappable, including the space under a small marker.
      chart.getZr().on("click", ({ offsetX, offsetY }) => {
        if (!chart.containPixel({ gridIndex: 0 }, [offsetX, offsetY])) return;
        const index = chart.convertFromPixel({ xAxisIndex: 0 }, offsetX);
        if (typeof index === "number" && clickLabels[index])
          clickRef.current?.({ name: clickLabels[index], dataIndex: index });
      });
    } else chart.on("click", (params) => clickRef.current?.(params as ChartClickParams));

    const unbind = bindChartViewport(chart);
    return () => {
      unbind();
      chart.off("click");
      chart.dispose();
      instanceRef.current = null;
    };
  }, [clickLabels]);

  React.useEffect(() => {
    instanceRef.current?.setOption(option, true);
  }, [option, clickLabels]);

  function zoom(factor: number) {
    const chart = instanceRef.current;
    if (!chart) return;
    chart.dispatchAction({
      type: "geoRoam",
      seriesIndex: 0,
      zoom: factor,
      originX: chart.getWidth() / 2,
      originY: chart.getHeight() / 2,
    });
  }

  return (
    <>
      <div className={`echart-box${compact ? " compact" : ""}${mapChart ? " map" : ""}`} ref={chartRef} />
      {mapChart && (
        <div className="map-controls" role="group" aria-label="地图视野">
          <button type="button" aria-label="放大地图" title="放大" onClick={() => zoom(1.4)}>
            <PlusOutlined />
          </button>
          <button type="button" aria-label="缩小地图" title="缩小" onClick={() => zoom(1 / 1.4)}>
            <MinusOutlined />
          </button>
          <button
            type="button"
            aria-label="恢复全国视野"
            title="恢复全国视野"
            onClick={() => instanceRef.current?.setOption(option, true)}
          >
            <AimOutlined />
          </button>
          <MapSize />
        </div>
      )}
    </>
  );
}

export function ChartHead({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="chart-head">
      <h3>{title}</h3>
      <span>{desc}</span>
    </div>
  );
}

function getBaseTooltip() {
  return {
    ...chartTooltip,
    trigger: "axis",
    axisPointer: { type: "shadow", shadowStyle: { color: "rgba(125,164,221,.08)" } },
  };
}

function ranking(
  labels: string[],
  values: number[],
  color: string,
  labelWidth: number,
  fare = false,
  formatFare = fmtMoney,
): EChartsCoreOption {
  const format = (value: number) => (fare ? formatFare(value) : value + " 次");
  return {
    tooltip: { ...getBaseTooltip(), valueFormatter: format },
    grid: { top: 4, right: fare ? (formatFare === fmtMoney ? 66 : 92) : 49, bottom: 4, left: labelWidth },
    xAxis: { type: "value", show: false },
    yAxis: {
      type: "category",
      data: labels,
      ...axisStyle,
      axisLine: { show: false },
      axisLabel: { ...axisStyle.axisLabel, color: palette.label, overflow: "truncate", width: labelWidth - 12 },
    },
    series: [
      {
        name: fare ? "票价" : "出行次数",
        type: "bar",
        data: values,
        barMaxWidth: 14,
        label: {
          show: true,
          position: "right",
          distance: 8,
          color: palette.value,
          fontSize: 12,
          textBorderWidth: 0,
          formatter: (p: { value: number }) => format(p.value),
        },
        itemStyle: {
          borderRadius: 4,
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: color + "80" },
            { offset: 1, color },
          ]),
        },
        emphasis: { focus: "series" },
      },
    ],
  };
}

export function getRankOption(points: ChartPoint[], color: string, labelWidth = 84) {
  const ordered = [...points].reverse();
  return ranking(
    ordered.map((p) => p.label),
    ordered.map((p) => p.value),
    color,
    labelWidth,
  );
}

export function getTopFareOption(
  records: Pick<TravelRecord, "train" | "from" | "to" | "fare">[],
  formatFare = fmtMoney,
) {
  return ranking(
    records.map((r) => r.train + " " + r.from + "→" + r.to),
    records.map((r) => r.fare),
    palette.teal,
    138,
    true,
    formatFare,
  );
}

export function getCountSeries<T>(records: T[], getKey: (record: T) => string): ChartPoint[] {
  const counts = records.reduce<Record<string, number>>((acc, record) => {
    const key = getKey(record) || "未填写";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, Object.create(null));

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));
}

function gradient(color: string) {
  return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
    { offset: 0, color },
    { offset: 1, color: color + "60" },
  ]);
}

export function distribution(
  labels: string[],
  values: number[],
  color: string,
  shape: "bar" | "smooth" | "step" = "bar",
): EChartsCoreOption {
  const baseOption = {
    tooltip: getBaseTooltip(),
    grid: { top: 24, left: 32, right: 6, bottom: 28 },
    xAxis: { type: "category", data: labels, ...axisStyle, axisLabel: { ...axisStyle.axisLabel, interval: 0 } },
    yAxis: { type: "value", minInterval: 1, ...axisStyle, splitLine: splitLineStyle },
    series: [
      {
        type: shape === "bar" ? "bar" : "line",
        ...(shape === "bar"
          ? {}
          : {
              smooth: shape === "smooth" ? 0.28 : false,
              step: shape === "step" ? "middle" : false,
              symbol: "circle",
              symbolSize: 10,
              showAllSymbol: true,
              lineStyle: { width: 2.5, color },
              areaStyle: { color: gradient(color), opacity: 0.37 },
            }),
        name: "行程数",
        data: values,
        barMaxWidth: 28,
        itemStyle: { color: gradient(color), borderRadius: [4, 4, 0, 0] },
        label: { show: true, position: "top", color: palette.value, fontSize: 12, textBorderWidth: 0 },
      },
    ],
  };
  if (labels.every((label) => label.length <= 2)) return baseOption;
  return {
    ...baseOption,
    media: [
      {
        query: { maxWidth: 380 },
        option: {
          grid: { bottom: 48 },
          xAxis: {
            axisLabel: {
              hideOverlap: false,
              lineHeight: 17,
              formatter: (label: string, index: number) => (index % 2 ? "\n" + label : label),
            },
          },
        },
      },
      { option: { grid: { bottom: 28 }, xAxis: { axisLabel: { hideOverlap: true, formatter: "{value}" } } } },
    ],
  };
}

export function trend(
  labels: string[],
  counts: number[],
  values: (number | null)[],
  measure = "票价支出（元）",
  countName = "出行次数",
): EChartsCoreOption {
  return {
    color: [palette.blue, palette.teal],
    tooltip: getBaseTooltip(),
    legend: { top: 4, left: 0, textStyle: { color: palette.label }, itemGap: 24, itemWidth: 15, itemHeight: 9 },
    grid: { top: 65, bottom: 28, left: 39, right: 55 },
    xAxis: { type: "category", data: labels, ...axisStyle },
    yAxis: [
      { type: "value", ...axisStyle, minInterval: 1, splitLine: splitLineStyle },
      { type: "value", ...axisStyle, splitLine: { show: false } },
    ],
    series: [
      {
        name: countName,
        type: "bar",
        data: counts,
        barMaxWidth: 26,
        itemStyle: { borderRadius: [4, 4, 0, 0], color: gradient(palette.blue) },
      },
      {
        name: measure,
        type: "line",
        smooth: 0.28,
        symbol: "circle",
        symbolSize: 7,
        yAxisIndex: 1,
        data: values,
        lineStyle: { color: palette.teal, width: 2.5 },
        itemStyle: { color: palette.teal, borderColor: "#103544", borderWidth: 1 },
        areaStyle: { color: gradient(palette.teal), opacity: 0.12 },
      },
    ],
  };
}

export function DistributionRing({
  points,
  onSelect,
  onTotal,
}: {
  points: ChartPoint[];
  onSelect: (label: string) => void;
  onTotal?: () => void;
}) {
  const total = points.reduce((sum, p) => sum + p.value, 0);
  const option = React.useMemo<EChartsCoreOption>(
    () => ({
      color: chartColors,
      tooltip: { ...getBaseTooltip(), trigger: "item", confine: true, formatter: "{b} · {c} 次 ({d}%)" },
      series: [
        {
          type: "pie",
          radius: ["61%", "83%"],
          padAngle: points.length > 1 ? 1 : 0,
          label: { show: false },
          labelLine: { show: false },
          itemStyle: { borderWidth: 0, borderRadius: points.length > 1 ? 3 : 0 },
          emphasis: { scaleSize: 4 },
          data: points.map((p) => ({ name: p.label, value: p.value })),
        },
      ],
    }),
    [points],
  );
  return (
    <div className="rail-donut">
      <div className="ring-chart">
        <EChart option={option} onChartClick={(p) => onSelect(String(p.name))} />
        <div className="ring-total">
          {onTotal ? (
            <button className="ring-center" onClick={onTotal}>
              <strong>{total}</strong>总行程
            </button>
          ) : (
            <>
              <strong>{total}</strong>总行程
            </>
          )}
        </div>
      </div>
      <div className="ring-legend">
        {points.map((point, i) => (
          <button key={point.label} disabled={!point.value} onClick={() => onSelect(point.label)}>
            <i style={{ background: chartColors[i % chartColors.length] }} />
            {point.label}
            <b>{point.value}</b>
            <span>{((100 * point.value) / total).toFixed(1)}%</span>
          </button>
        ))}
      </div>
    </div>
  );
}

type Bucket<T> = { labels: string[]; index: (row: T) => number };
export function ActivityGrid<T>({
  hours,
  week,
  title = "出发热力图",
  records,
  open,
}: {
  hours: Bucket<T>;
  week: Bucket<T>;
  title?: string;
  records: T[];
  open: (title: string, rows: T[]) => void;
}) {
  const cells = hours.labels.map((_, h) =>
    week.labels.map((_, d) => records.filter((r) => hours.index(r) === h && week.index(r) === d)),
  );
  const max = Math.max(1, ...cells.flat().map((rows) => rows.length));
  return (
    <section data-jump="出行热力图" className="panel dashboard-wide">
      <ChartHead title={title} desc="颜色越亮，出发次数越多" />
      <div className="rail-heat">
        <span />
        {week.labels.map((day) => (
          <span key={day}>{day}</span>
        ))}
        {cells.map((row, h) => (
          <React.Fragment key={h}>
            <span>{hours.labels[h]}</span>
            {row.map((rows, d) => {
              const title = week.labels[d] + " " + hours.labels[h];
              const ratio = rows.length / max;
              return (
                <button
                  key={d}
                  disabled={!rows.length}
                  style={{
                    background: rows.length ? "hsl(219 60% " + (25 + ratio * 39) + "%)" : "#192a43",
                    color: !rows.length ? palette.axis : ratio > 0.7 ? "#071529" : "#edf5ff",
                  }}
                  aria-label={title + " " + rows.length + "次"}
                  onClick={() => open(title, rows)}
                >
                  {rows.length || "–"}
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}
