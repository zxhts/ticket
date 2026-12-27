"use client";

import {
  PlusOutlined,
  MinusOutlined,
  AimOutlined,
  CalendarOutlined,
  EnvironmentOutlined,
  WalletOutlined,
  SwapOutlined,
  ScheduleOutlined,
  FilterOutlined,
} from "@ant-design/icons";
import React from "react";
import { bindChartViewport } from "../utils/chartViewport";
import { stationCityMap } from "../utils/stationCities";
import SouthChinaSeaInset from "./SouthChinaSeaInset";
import JourneyMap from "./JourneyMap";
import { Modal } from "antd";
import * as echarts from "echarts/core";
import type { EChartsCoreOption } from "echarts/core";
import { BarChart, EffectScatterChart, LineChart, MapChart, PieChart, ScatterChart } from "echarts/charts";
import {
  GeoComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  TransformComponent,
} from "echarts/components";
import { LabelLayout } from "echarts/features";
import { CanvasRenderer, SVGRenderer } from "echarts/renderers";
import type { TravelRecord } from "@/src/backend/types/travel";
import { fmtMoney, getStats } from "@/src/frontend/utils/travel";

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
  CanvasRenderer,
  SVGRenderer,
]);

type Props = {
  records: TravelRecord[];
};

type ChartPoint = {
  label: string;
  value: number;
};

type SummaryPoint = ChartPoint & {
  records: TravelRecord[];
};

type CityPoint = {
  name: string;
  value: [number, number, number];
  records: TravelRecord[];
};

type CityArea = {
  name: string;
  adcode: string;
  file: string;
  records: TravelRecord[];
  value: number;
};

type CityAreaIndexEntry = {
  adcode: string;
  file: string;
  name: string;
  alias: string;
  province: string;
};

type CityAreaIndex = Record<string, CityAreaIndexEntry>;

type RecentCityVisit = {
  city: string;
  date: string;
};

type ChartClickParams = {
  name?: string;
  seriesName?: string;
  dataIndex?: number;
  data?: {
    name?: string;
    value?: number;
    records?: TravelRecord[];
  };
};

type DetailState = {
  title: string;
  records: TravelRecord[];
  summary?: SummaryPoint[];
} | null;

const chartColors = ["#588cec", "#38c6bd", "#9986df", "#eab469", "#dc7fa6", "#62b8e5", "#a2c56c", "#e5856c"];
const axisStyle = {
  axisLine: { lineStyle: { color: "rgba(97,163,255,0.28)" } },
  axisLabel: { color: "#93a8c6" },
  axisTick: { show: false },
};
const splitLineStyle = { lineStyle: { color: "rgba(97,163,255,0.16)", type: "dashed" } };
export default function StatisticsDashboard({ records }: Props) {
  const [selectedYear, setSelectedYear] = React.useState("全部");
  const [detailStack, setDetailStack] = React.useState<DetailState[]>([]);
  const detailScrollRef = React.useRef<number[]>([]);
  const detailBodyRef = React.useRef<HTMLDivElement | null>(null);
  const [mapReady, setMapReady] = React.useState(false);
  const [cityAreaIndex, setCityAreaIndex] = React.useState<CityAreaIndex | null>(null);
  const sortedRecords = React.useMemo(() => [...records].sort((a, b) => b.date.localeCompare(a.date)), [records]);
  const detailState = detailStack[detailStack.length - 1] ?? null;
  const years = React.useMemo(
    () => Array.from(new Set(sortedRecords.map((record) => record.date.slice(0, 4)))).sort(),
    [sortedRecords],
  );
  const [trainType, setTrainType] = React.useState("");
  const [monthly, setMonthly] = React.useState(false);
  const filteredRecords = React.useMemo(
    () =>
      sortedRecords.filter(
        (r) =>
          (selectedYear === "全部" || r.date.startsWith(selectedYear)) &&
          (!trainType || getTrainType(r.train) === trainType),
      ),
    [selectedYear, trainType, sortedRecords],
  );
  const stats = getStats(filteredRecords);
  const byMonth = monthly || selectedYear !== "全部";
  const periods = byMonth ? Array.from({ length: 12 }, (_, i) => i + 1 + "月") : years;
  const buckets = periods.map((period) =>
    filteredRecords.filter((r) =>
      byMonth ? Number(r.date.slice(5, 7)) === parseInt(period) : r.date.startsWith(period),
    ),
  );
  const totals = buckets.map(getStats);
  const days = new Set(filteredRecords.map((r) => r.date.slice(0, 10))).size;
  const seatDistribution = React.useMemo(
    () => getCountSeries(filteredRecords, (record) => record.seat),
    [filteredRecords],
  );
  const trainTypeDistribution = React.useMemo(
    () => getCountSeries(filteredRecords, (record) => getTrainType(record.train)),
    [filteredRecords],
  );
  const trainNumbers = React.useMemo(
    () => getCountSeries(filteredRecords, (record) => record.train).slice(0, 10),
    [filteredRecords],
  );
  const arrivalStations = React.useMemo(
    () => getCountSeries(filteredRecords, (record) => record.to).slice(0, 10),
    [filteredRecords],
  );
  const departureStations = React.useMemo(
    () => getCountSeries(filteredRecords, (record) => record.from).slice(0, 10),
    [filteredRecords],
  );
  const cities = React.useMemo(
    () => getCountSeries(filteredRecords, (record) => normalizeCity(record.to, cityAreaIndex)).slice(0, 10),
    [cityAreaIndex, filteredRecords],
  );
  const departureCities = React.useMemo(
    () => getCountSeries(filteredRecords, (record) => normalizeCity(record.from, cityAreaIndex)).slice(0, 10),
    [cityAreaIndex, filteredRecords],
  );
  const topRoutes = React.useMemo(
    () => getCountSeries(filteredRecords, (record) => `${record.from} → ${record.to}`).slice(0, 10),
    [filteredRecords],
  );
  const topFareRecords = React.useMemo(
    () => [...filteredRecords].sort((a, b) => b.fare - a.fare).slice(0, 10),
    [filteredRecords],
  );
  const topFareChartRecords = React.useMemo(() => [...topFareRecords].reverse(), [topFareRecords]);
  const lowFareRecords = React.useMemo(
    () => [...filteredRecords].sort((a, b) => a.fare - b.fare).slice(0, 10),
    [filteredRecords],
  );
  const lowFareChartRecords = React.useMemo(() => [...lowFareRecords].reverse(), [lowFareRecords]);
  const trainNumberOption = React.useMemo(() => getRankOption(trainNumbers, "#2563eb"), [trainNumbers]);
  const arrivalStationOption = React.useMemo(() => getRankOption(arrivalStations, "#1f6feb"), [arrivalStations]);
  const departureStationOption = React.useMemo(() => getRankOption(departureStations, "#0ea5e9"), [departureStations]);
  const cityOption = React.useMemo(() => getRankOption(cities, "#0f9d74"), [cities]);
  const departureCityOption = React.useMemo(() => getRankOption(departureCities, "#14b8a6"), [departureCities]);
  const routeOption = React.useMemo(() => getRankOption(topRoutes, "#1f6feb", 120), [topRoutes]);
  const topFareOption = React.useMemo(() => getTopFareOption(topFareChartRecords), [topFareChartRecords]);
  const lowFareOption = React.useMemo(() => getTopFareOption(lowFareChartRecords), [lowFareChartRecords]);
  const visitedCitySummary = React.useMemo(
    () => getVisitedCitySummary(filteredRecords, cityAreaIndex),
    [cityAreaIndex, filteredRecords],
  );
  const cityAreas = React.useMemo(
    () => getVisitedCityAreas(visitedCitySummary, cityAreaIndex),
    [cityAreaIndex, visitedCitySummary],
  );
  const mapOption = React.useMemo(() => getTravelMapOption(cityAreas), [cityAreas]);
  const mapStats = React.useMemo(
    () => getTravelMapStats(filteredRecords, cityAreaIndex),
    [cityAreaIndex, filteredRecords],
  );

  React.useEffect(() => {
    let active = true;

    fetch("/maps/cities/index.json")
      .then((response) => {
        if (!response.ok) throw new Error("Failed to load city area index");
        return response.json();
      })
      .then((index: CityAreaIndex) => {
        if (active) setCityAreaIndex(index);
      })
      .catch(() => {
        if (active) setCityAreaIndex({});
      });

    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    let active = true;
    setMapReady(false);

    if (!cityAreaIndex) return;

    Promise.all([
      fetch("/maps/china-mainland.json").then((response) => {
        if (!response.ok) throw new Error("Failed to load china map");
        return response.json();
      }),
      ...cityAreas.map((area) =>
        fetch(area.file).then((response) => {
          if (!response.ok) throw new Error(`Failed to load city map ${area.adcode}`);
          return response.json();
        }),
      ),
    ])
      .then(([chinaGeoJson, ...cityMaps]) => {
        const cityFeatureMap = new Map<string, Record<string, unknown>>();
        cityMaps.forEach((geoJson, index) => {
          cityFeatureMap.set(cityAreas[index].adcode, geoJson as Record<string, unknown>);
        });

        const featureCollection = buildTravelCityFeatureCollection(
          cityAreas,
          cityFeatureMap,
          chinaGeoJson as Record<string, unknown>,
        );
        if (!active) return;
        echarts.registerMap("travel-mainland-city-map", featureCollection as never);
        if (active) setMapReady(true);
      })
      .catch(() => {
        if (active) setMapReady(false);
      });

    return () => {
      active = false;
    };
  }, [cityAreaIndex, cityAreas]);

  React.useLayoutEffect(() => {
    if (!detailState || !detailBodyRef.current) return;
    detailBodyRef.current.scrollTop = detailScrollRef.current[detailStack.length - 1] ?? 0;
  }, [detailState, detailStack.length]);

  return (
    <div className="dashboard-grid">
      <div className="rail-hero dashboard-wide">
        <div>
          <small>RAIL ANALYTICS</small>
          <h2>铁路出行总览</h2>
          <p>
            {filteredRecords.length
              ? [filteredRecords.at(-1), filteredRecords[0]]
                  .map((r) => r?.date.slice(0, 10).replaceAll("-", "."))
                  .join("  —  ")
              : "暂无匹配行程"}
          </p>
        </div>
        <div className="rail-filters">
          <label>
            <CalendarOutlined />
            <select aria-label="年份" value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)}>
              <option value="全部">全部年份</option>
              {[...years].reverse().map((y) => (
                <option key={y} value={y}>
                  {y} 年
                </option>
              ))}
            </select>
          </label>
          <label>
            <FilterOutlined />
            <select aria-label="车次类型" value={trainType} onChange={(e) => setTrainType(e.target.value)}>
              <option value="">全部车型</option>
              {Array.from(new Set(records.map((r) => getTrainType(r.train))))
                .sort()
                .map((t) => (
                  <option key={t}>{t}</option>
                ))}
            </select>
          </label>
        </div>
      </div>
      <div className="dashboard-wide rail-metrics">
        <Metric
          icon={<ScheduleOutlined />}
          label="累计行程"
          value={stats.totalTrips + " 次"}
          note={days + " 个出行日"}
          values={totals.map((t) => t.totalTrips)}
          onClick={() => openDetails("行程明细", filteredRecords)}
        />
        <Metric
          icon={<WalletOutlined />}
          label="累计支出"
          value={"¥" + stats.totalFare.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}
          note={"均价 " + fmtMoney(stats.totalFare / (stats.totalTrips || 1))}
          values={totals.map((t) => t.totalFare)}
          onClick={() => openDetails("票价明细", filteredRecords)}
        />
        <Metric
          icon={<SwapOutlined />}
          label="出行线路"
          value={stats.uniqueRoutes + " 条"}
          note={new Set(filteredRecords.map((r) => r.train)).size + " 个车次"}
          values={totals.map((t) => t.uniqueRoutes)}
          onClick={() =>
            openSummary(
              "线路统计",
              getGroupedSummary(filteredRecords, (r) => r.from + " → " + r.to),
            )
          }
        />
        <Metric
          icon={<EnvironmentOutlined />}
          label="到访城市"
          value={visitedCitySummary.length + " 座"}
          note={new Set(filteredRecords.flatMap((r) => [r.from, r.to])).size + " 个车站"}
          values={buckets.map((b) => getVisitedCitySummary(b, cityAreaIndex).length)}
          onClick={() => openSummary("到访城市", visitedCitySummary)}
        />
      </div>
      {!filteredRecords.length ? (
        <section className="panel dashboard-wide">暂无匹配行程，请调整年份或车型。</section>
      ) : (
        <>
          <div className="dashboard-wide rail-feature">
            <section className="panel">
              <div className="chart-head">
                <h3>出行与支出趋势</h3>
                {selectedYear === "全部" ? (
                  <div className="rail-switch">
                    {["年度", "月份"].map((t, i) => (
                      <button key={t} aria-pressed={monthly === !!i} onClick={() => setMonthly(!!i)}>
                        {t}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span>按月统计</span>
                )}
              </div>
              <EChart
                option={trend(periods, totals)}
                onChartClick={(p) => openDetails(String(p.name) + " 行程", buckets[Number(p.dataIndex)])}
              />
            </section>
            <section className="panel">
              <ChartHead title="席别分布" desc={seatDistribution.length + " 种席别"} />
              <DistributionRing points={seatDistribution} onSelect={showSeat} />
            </section>
          </div>
          <div className="dashboard-wide rail-patterns">
            {dimensions.map(({ title, labels, index, color }) => {
              const groups = labels.map((_, i) => filteredRecords.filter((r) => index(r) === i));
              return (
                <section key={title} className="panel">
                  <ChartHead title={title} desc="行程数 · 次" />
                  <EChart
                    option={distribution(
                      labels,
                      groups.map((g) => g.length),
                      color,
                    )}
                    onChartClick={(p) => openDetails(title + " · " + p.name, groups[Number(p.dataIndex)])}
                  />
                </section>
              );
            })}
          </div>
          <JourneyMap key={selectedYear + trainType} mode="train" records={filteredRecords} />
          <ActivityGrid records={filteredRecords} open={openDetails} />
          <div className="dashboard-wide rail-breakdown">
            {(
              [
                ["出发城市", (r: TravelRecord) => normalizeCity(r.from, cityAreaIndex)],
                ["到达城市", (r: TravelRecord) => normalizeCity(r.to, cityAreaIndex)],
                ["出发车站", (r: TravelRecord) => r.from],
                ["到达车站", (r: TravelRecord) => r.to],
                ["乘坐车次", (r: TravelRecord) => r.train],
              ] as const
            ).map(([label, key]) => {
              const summary = getGroupedSummary(filteredRecords, key);
              return (
                <button key={String(label)} onClick={() => openSummary(String(label), summary)}>
                  {String(label)} <b>{summary.length}</b> ›
                </button>
              );
            })}
          </div>
          <section className="panel chart-panel dashboard-wide travel-map-panel">
            <ChartHead title="到过的城市地图" desc="按住 Ctrl 或 ⌘ 滚轮缩放" />
            <div className="travel-map-stage">
              <div className="map-viewport">
                {mapReady ? (
                  <EChart
                    option={mapOption}
                    mapChart
                    onChartClick={(params) => {
                      const city = String(params.name || "");
                      const pointRecords = params.data?.records;
                      if (!pointRecords?.length) return;
                      openDetails(`城市 ${city} 明细`, pointRecords);
                    }}
                  />
                ) : (
                  <div className="map-loading">地图加载中...</div>
                )}

                {mapReady ? <SouthChinaSeaInset /> : null}
              </div>
              <div className="travel-map-summary">
                <p className="travel-map-caption">已点亮中国</p>
                <div className="travel-map-value">
                  {mapStats.cityCount}
                  <span>个城市</span>
                </div>
                <div className="travel-map-meta">
                  <span>{filteredRecords.length} 条行程</span>
                  <span>{selectedYear === "全部" ? "全部年份" : `${selectedYear} 年`}</span>
                </div>
                <div className="travel-map-recent">
                  {mapStats.recentCities.map((item) => (
                    <div className="travel-map-recent-item" key={`${item.city}-${item.date}`}>
                      <strong>{item.city}</strong>
                      <span>{item.date.replaceAll("-", ".")}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="panel chart-panel">
            <ChartHead title="车次类型占比" desc={trainTypeDistribution.length + " 种车次类型"} />
            <DistributionRing
              points={trainTypeDistribution}
              onSelect={(label) =>
                openDetails(
                  label + "明细",
                  filteredRecords.filter((record) => getTrainType(record.train) === label),
                )
              }
            />
          </section>

          <section className="panel chart-panel">
            <ChartHead title="单趟车次乘坐" desc="Top 10" />
            <EChart
              option={trainNumberOption}
              compact
              onChartClick={(params) =>
                openDetails(
                  `${params.name || "车次"} 明细`,
                  filteredRecords.filter((record) => record.train === params.name),
                )
              }
            />
          </section>

          <section className="panel chart-panel">
            <ChartHead title="热门到达车站" desc="Top 10" />
            <EChart
              option={arrivalStationOption}
              compact
              onChartClick={(params) =>
                openDetails(
                  `到达 ${params.name || "车站"} 明细`,
                  filteredRecords.filter((record) => record.to === params.name),
                )
              }
            />
          </section>

          <section className="panel chart-panel">
            <ChartHead title="热门出发车站" desc="Top 10" />
            <EChart
              option={departureStationOption}
              compact
              onChartClick={(params) =>
                openDetails(
                  `出发 ${params.name || "车站"} 明细`,
                  filteredRecords.filter((record) => record.from === params.name),
                )
              }
            />
          </section>

          <section className="panel chart-panel">
            <ChartHead title="热门到达城市" desc="Top 10" />
            <EChart
              option={cityOption}
              compact
              onChartClick={(params) =>
                openDetails(
                  `到达 ${params.name || "城市"} 明细`,
                  filteredRecords.filter((record) => normalizeCity(record.to, cityAreaIndex) === params.name),
                )
              }
            />
          </section>

          <section className="panel chart-panel">
            <ChartHead title="热门出发城市" desc="Top 10" />
            <EChart
              option={departureCityOption}
              compact
              onChartClick={(params) =>
                openDetails(
                  `出发 ${params.name || "城市"} 明细`,
                  filteredRecords.filter((record) => normalizeCity(record.from, cityAreaIndex) === params.name),
                )
              }
            />
          </section>

          <section className="panel chart-panel">
            <ChartHead title="高频线路" desc="Top 10" />
            <EChart
              option={routeOption}
              compact
              onChartClick={(params) =>
                openDetails(
                  `${params.name || "线路"}明细`,
                  filteredRecords.filter((record) => `${record.from} → ${record.to}` === params.name),
                )
              }
            />
          </section>

          <section className="panel chart-panel">
            <ChartHead title="单次最贵票价" desc="Top 10" />
            <EChart
              option={topFareOption}
              compact
              onChartClick={(params) => {
                const record = topFareChartRecords[params.dataIndex ?? -1];
                if (record) openDetails(`${record.train} ${record.from} → ${record.to}`, [record]);
              }}
            />
          </section>

          <section className="panel chart-panel">
            <ChartHead title="单次最低票价" desc="Top 10" />
            <EChart
              option={lowFareOption}
              compact
              onChartClick={(params) => {
                const record = lowFareChartRecords[params.dataIndex ?? -1];
                if (record) openDetails(`${record.train} ${record.from} → ${record.to}`, [record]);
              }}
            />
          </section>

          <section className="panel list-panel recent-panel">
            <div className="panel-head">
              <div>
                <p className="section-label">最近记录</p>
                <h2>行程明细</h2>
              </div>
              <div className="chip">{filteredRecords.length} 条</div>
            </div>
            <div className="record-list compact">
              {filteredRecords.map((record, index) => (
                <article className="record" key={`${record.id}-${index}`}>
                  <div>
                    <strong>
                      {record.from} → {record.to}
                    </strong>
                    <div className="meta">{getRecordMeta(record)}</div>
                  </div>
                  <div className="price">{fmtMoney(record.fare)}</div>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
      <Modal
        title={
          detailState ? (
            <div className="modal-head">
              {detailStack.length > 1 ? (
                <button className="modal-back" type="button" onClick={goBack}>
                  返回上一级
                </button>
              ) : null}
              <span>
                {detailState.title}（{(detailState.summary || detailState.records).length} 条）
              </span>
            </div>
          ) : (
            "明细"
          )
        }
        open={Boolean(detailState)}
        onCancel={() => {
          detailScrollRef.current = [];
          setDetailStack([]);
        }}
        footer={null}
        width={820}
      >
        {detailState?.summary ? (
          <div className="summary-list" ref={detailBodyRef}>
            {detailState.summary.map((item) => (
              <article className="summary-row" key={item.label}>
                <strong>{item.label}</strong>
                <button
                  className="summary-count"
                  type="button"
                  onClick={() => openDetails(`${item.label} 明细`, item.records)}
                >
                  {item.value} 次
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="detail-list" ref={detailBodyRef}>
            {detailState?.records.map((record, index) => (
              <article className="record" key={`${record.id}-${index}`}>
                <div>
                  <strong>
                    {record.from} → {record.to}
                  </strong>
                  <div className="meta">{getRecordMeta(record)}</div>
                </div>
                <div className="price">{fmtMoney(record.fare)}</div>
              </article>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );

  function showSeat(seat: string) {
    openDetails(
      seat + " 明细",
      filteredRecords.filter((r) => r.seat === seat),
    );
  }

  function openDetails(title: string, nextRecords: TravelRecord[]) {
    const nextState = {
      title,
      records: [...nextRecords].sort((a, b) => b.date.localeCompare(a.date)),
    };

    setDetailStack((current) => {
      if (current.length) {
        detailScrollRef.current[current.length - 1] = detailBodyRef.current?.scrollTop ?? 0;
      }

      if (current.length && current[current.length - 1]?.summary) {
        detailScrollRef.current[current.length] = 0;
        return [...current, nextState];
      }

      detailScrollRef.current = [0];
      return [nextState];
    });
  }

  function openSummary(title: string, summary: SummaryPoint[]) {
    detailScrollRef.current = [0];
    setDetailStack([
      {
        title,
        records: [],
        summary,
      },
    ]);
  }

  function goBack() {
    setDetailStack((current) => {
      if (current.length) {
        detailScrollRef.current[current.length - 1] = detailBodyRef.current?.scrollTop ?? 0;
      }
      return current.slice(0, -1);
    });
  }
}

function EChart({
  option,
  compact = false,
  mapChart = false,
  vector = false,
  onChartClick,
}: {
  option: EChartsCoreOption;
  compact?: boolean;
  mapChart?: boolean;
  vector?: boolean;
  onChartClick?: (params: ChartClickParams) => void;
}) {
  const chartRef = React.useRef<HTMLDivElement | null>(null);
  const instanceRef = React.useRef<echarts.ECharts | null>(null);
  const clickRef = React.useRef(onChartClick);

  clickRef.current = onChartClick;

  React.useEffect(() => {
    if (!chartRef.current) return;
    const chart = echarts.init(
      chartRef.current,
      {
        textStyle: { color: "#b6c9e3" },
        categoryAxis: { axisLabel: { color: "#b6c9e3" } },
        animation: false,
      },
      mapChart || vector
        ? { renderer: "svg" }
        : { renderer: "canvas", devicePixelRatio: Math.min(1.5, window.devicePixelRatio) },
    );
    instanceRef.current = chart;
    chart.on("click", (params) => clickRef.current?.(params as ChartClickParams));

    const unbind = bindChartViewport(chart);
    return () => {
      unbind();
      chart.off("click");
      chart.dispose();
      instanceRef.current = null;
    };
  }, [mapChart, vector]);

  React.useEffect(() => {
    instanceRef.current?.setOption(option, true);
  }, [option]);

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
        </div>
      )}
    </>
  );
}

function ChartHead({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="chart-head">
      <h3>{title}</h3>
      <span>{desc}</span>
    </div>
  );
}

function getBaseTooltip() {
  return {
    trigger: "axis",
    backgroundColor: "rgba(6,18,42,0.94)",
    borderColor: "rgba(56,189,248,0.34)",
    borderWidth: 1,
    textStyle: { color: "#eef6ff" },
    extraCssText: "box-shadow:0 16px 36px rgba(0,32,82,0.28);border-radius:10px;backdrop-filter:blur(8px);",
  };
}

function getRankOption(points: ChartPoint[], color: string, labelWidth = 88): EChartsCoreOption {
  const ordered = [...points].reverse();

  return {
    color: [color],
    tooltip: getBaseTooltip(),
    grid: { top: 8, right: 24, bottom: 18, left: labelWidth },
    xAxis: { type: "value", ...axisStyle, splitLine: splitLineStyle },
    yAxis: {
      type: "category",
      data: ordered.map((item) => item.label),
      ...axisStyle,
      axisLabel: { color: "#acc4e1", overflow: "truncate", width: labelWidth - 12 },
    },
    series: [
      {
        name: "出行次数",
        type: "bar",
        data: ordered.map((item) => item.value),
        barMaxWidth: 18,
        itemStyle: {
          borderRadius: [0, 5, 5, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: `${color}66` },
            { offset: 1, color },
          ]),
          shadowBlur: 10,
          shadowColor: `${color}44`,
        },
        emphasis: { focus: "series" },
      },
    ],
  };
}

function getTopFareOption(records: TravelRecord[]): EChartsCoreOption {
  return {
    color: ["#0ea5e9"],
    tooltip: {
      ...getBaseTooltip(),
      valueFormatter: (value: number | string) => (typeof value === "number" ? fmtMoney(value) : `${value}`),
    },
    grid: { top: 8, right: 28, bottom: 18, left: 138 },
    xAxis: {
      type: "value",
      ...axisStyle,
      axisLabel: { color: "#acc4e1", formatter: (value: number) => `¥${value}` },
      splitLine: splitLineStyle,
    },
    yAxis: {
      type: "category",
      data: records.map((record) => `${record.train} ${record.from}→${record.to}`),
      ...axisStyle,
      axisLabel: { color: "#acc4e1", overflow: "truncate", width: 126 },
    },
    series: [
      {
        name: "票价",
        type: "bar",
        data: records.map((record) => record.fare),
        barMaxWidth: 18,
        itemStyle: {
          borderRadius: [0, 5, 5, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: "rgba(14,165,233,0.35)" },
            { offset: 1, color: "#0ea5e9" },
          ]),
          shadowBlur: 10,
          shadowColor: "rgba(14,165,233,0.25)",
        },
        emphasis: { focus: "series" },
      },
    ],
  };
}

function getTravelMapOption(cityAreas: CityArea[]): EChartsCoreOption {
  return {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "item",
      confine: true,
      backgroundColor: "rgba(6,18,42,0.94)",
      borderColor: "rgba(56,189,248,0.34)",
      borderWidth: 1,
      textStyle: { color: "#eef6ff" },
      formatter: (params: { name?: string; data?: { records?: TravelRecord[]; value?: number } }) => {
        if (!params.data?.records?.length) return "";
        return `${params.name || ""}<br/>到达/出发记录：${params.data.value || params.data.records.length}`;
      },
    },
    series: [
      {
        name: "到过的城市",
        type: "map",
        map: "travel-mainland-city-map",
        layoutCenter: ["50%", "50%"],
        layoutSize: "122%",
        scaleLimit: { min: 1, max: 10 },
        labelLayout: { hideOverlap: true },
        roam: true,
        selectedMode: false,
        nameProperty: "name",
        data: cityAreas.map((item) => ({
          name: item.name,
          value: item.value,
          records: item.records,
          itemStyle: {
            areaColor: "rgba(56, 189, 248, 0.58)",
            borderColor: "#49c8ff",
            borderWidth: 1.2,
          },
          label: {
            show: true,
            color: "#edfcff",
            fontSize: 13,
            fontWeight: 600,
            textBorderColor: "#0b203b",
            textBorderWidth: 2,
          },
          emphasis: {
            itemStyle: {
              areaColor: "rgba(14, 165, 233, 0.72)",
              borderColor: "#0284c7",
              borderWidth: 1.4,
            },
            label: {
              show: true,
              color: "#edfcff",
              fontSize: 13,
              fontWeight: 600,
              textBorderColor: "#0b203b",
              textBorderWidth: 2,
            },
          },
        })),
        label: {
          show: false,
        },
        itemStyle: {
          areaColor: "#192f4d",
          borderColor: "#497cb2",
          borderWidth: 1,
        },
        emphasis: {
          disabled: true,
          itemStyle: {
            areaColor: "#192f4d",
          },
        },
        zlevel: 3,
      },
    ],
  };
}

function getTravelMapStats(records: TravelRecord[], cityAreaIndex: CityAreaIndex | null) {
  const visitedCities = getVisitedCitySummary(records, cityAreaIndex);
  const seen = new Set<string>();
  const recentCities: RecentCityVisit[] = [];

  for (const record of records) {
    for (const city of [normalizeCity(record.to, cityAreaIndex), normalizeCity(record.from, cityAreaIndex)]) {
      if (seen.has(city)) continue;
      seen.add(city);
      recentCities.push({ city, date: record.date });
      if (recentCities.length >= 4) break;
    }

    if (recentCities.length >= 4) break;
  }

  return {
    cityCount: visitedCities.length,
    recentCities,
  };
}

function getVisitedCityAreas(summary: SummaryPoint[], cityAreaIndex: CityAreaIndex | null): CityArea[] {
  if (!cityAreaIndex) return [];
  return summary
    .map((item) => {
      const meta = getCityAreaMeta(item.label, cityAreaIndex);
      if (!meta) {
        console.warn(`[travel-map] Missing city area mapping: ${item.label}`);
      }
      if (!meta) return null;
      return {
        name: meta.alias || item.label,
        adcode: meta.adcode,
        file: meta.file,
        value: item.value,
        records: item.records,
      };
    })
    .filter(Boolean) as CityArea[];
}

function getCountSeries(records: TravelRecord[], getKey: (record: TravelRecord) => string): ChartPoint[] {
  const counts = records.reduce<Record<string, number>>((acc, record) => {
    const key = getKey(record) || "未填写";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));
}

function getGroupedSummary(records: TravelRecord[], getKey: (record: TravelRecord) => string): SummaryPoint[] {
  const groups = records.reduce<Record<string, TravelRecord[]>>((acc, record) => {
    const key = getKey(record) || "未填写";
    acc[key] = acc[key] || [];
    acc[key].push(record);
    return acc;
  }, {});

  return Object.entries(groups)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([label, groupRecords]) => ({
      label,
      value: groupRecords.length,
      records: groupRecords,
    }));
}

function getVisitedCitySummary(records: TravelRecord[], cityAreaIndex: CityAreaIndex | null): SummaryPoint[] {
  const groups = records.reduce<Record<string, Map<string, TravelRecord>>>((acc, record) => {
    for (const city of [normalizeCity(record.from, cityAreaIndex), normalizeCity(record.to, cityAreaIndex)]) {
      acc[city] = acc[city] || new Map<string, TravelRecord>();
      acc[city].set(record.id, record);
    }
    return acc;
  }, {});

  return Object.entries(groups)
    .map(([label, groupRecords]) => ({
      label,
      records: Array.from(groupRecords.values()),
    }))
    .map((item) => ({
      ...item,
      value: item.records.length,
    }))
    .sort((a, b) => b.value - a.value);
}

function buildTravelCityFeatureCollection(
  cityAreas: CityArea[],
  cityFeatureMap: Map<string, Record<string, unknown>>,
  chinaGeoJson: Record<string, unknown> | null,
) {
  const chinaFeatures = ((chinaGeoJson as { features?: Array<Record<string, unknown>> } | null)?.features || []).filter(
    (feature) => {
      const props = feature.properties as { name?: string } | undefined;
      return Boolean(String(props?.name || "").trim());
    },
  );

  const cityFeatures = cityAreas.flatMap((cityArea) => {
    const cityGeo = cityFeatureMap.get(cityArea.adcode);
    const targetFeature = (cityGeo as { features?: Array<Record<string, unknown>> } | undefined)?.features?.[0];
    if (!targetFeature) return [];

    return [
      {
        ...targetFeature,
        geometry: clipMainlandGeometry(targetFeature.geometry),
        properties: {
          ...(targetFeature.properties as Record<string, unknown>),
          name: cityArea.name,
        },
      },
    ];
  });

  return {
    type: "FeatureCollection",
    features: [...chinaFeatures, ...cityFeatures],
  };
}

function clipMainlandGeometry(geometry: unknown) {
  const typedGeometry = geometry as { type?: string; coordinates?: unknown[] } | undefined;
  if (!typedGeometry?.coordinates) return geometry;

  if (typedGeometry.type === "Polygon") {
    const coordinates = (typedGeometry.coordinates as number[][][]).filter((ring) => getMaxLatitude(ring) >= 17.5);
    return coordinates.length ? { ...typedGeometry, coordinates } : typedGeometry;
  }

  if (typedGeometry.type === "MultiPolygon") {
    const coordinates = (typedGeometry.coordinates as number[][][][]).filter(
      (polygon) => Math.max(...polygon.map(getMaxLatitude)) >= 17.5,
    );
    return coordinates.length ? { ...typedGeometry, coordinates } : typedGeometry;
  }

  return geometry;
}

function getMaxLatitude(ring: number[][]) {
  return ring.reduce((max, point) => Math.max(max, point[1] ?? -Infinity), -Infinity);
}

function getTrainType(train: string) {
  const prefix = train.match(/^[A-Z]/i)?.[0]?.toUpperCase();
  if (!prefix) return "普速数字";
  if (["G", "D", "C", "Z", "T", "K"].includes(prefix)) return `${prefix} 字头`;
  return "其他";
}

function normalizeCity(station: string, cityAreaIndex?: CityAreaIndex | null) {
  const trimmedStation = station.trim();
  if (stationCityMap[trimmedStation]) return stationCityMap[trimmedStation];
  const normalizedStation =
    trimmedStation.replace(/(东|西|南|北|朝阳|丰台|通州|清河|机场|北站|南站|东站|西站)$/g, "").replace(/站$/g, "") ||
    trimmedStation;
  const meta = getCityAreaMeta(trimmedStation, cityAreaIndex) || getCityAreaMeta(normalizedStation, cityAreaIndex);
  return meta?.alias || normalizedStation;
}

function getCityAreaMeta(cityOrStation: string, cityAreaIndex?: CityAreaIndex | null) {
  if (!cityAreaIndex) return null;
  const target = cityOrStation.trim();
  if (!target) return null;
  if (cityAreaIndex[target]) return cityAreaIndex[target];

  return (
    Object.entries(cityAreaIndex)
      .filter(([alias]) => target.startsWith(alias) && alias.length >= 2)
      .sort((a, b) => b[0].length - a[0].length)[0]?.[1] || null
  );
}

function getRecordMeta(record: TravelRecord) {
  return [record.date, record.train, record.seat, record.seatNo, record.remark].filter(Boolean).join(" · ");
}

const dimensions: { title: string; labels: string[]; index: (r: TravelRecord) => number; color: string }[] = [
  {
    title: "出发时段",
    labels: ["0–4时", "4–8时", "8–12时", "12–16时", "16–20时", "20–24时"],
    index: (r) => Math.floor(Number(r.date.slice(11, 13)) / 4),
    color: "#4997ff",
  },
  {
    title: "星期偏好",
    labels: Array.from("一二三四五六日", (d) => "周" + d),
    index: (r) => (new Date(r.date.slice(0, 10)).getUTCDay() + 6) % 7,
    color: "#2adcca",
  },
  {
    title: "票价分布（整元）",
    labels: ["<50", "50–99", "100–199", "200–299", "300–499", "≥500"],
    index: (r) => [50, 100, 200, 300, 500].filter((n) => r.fare >= n).length,
    color: "#a58bff",
  },
];

function gradient(color: string) {
  return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
    { offset: 0, color },
    { offset: 1, color: color + "32" },
  ]);
}

function distribution(labels: string[], values: number[], color: string): EChartsCoreOption {
  return {
    tooltip: getBaseTooltip(),
    grid: { top: 24, left: 32, right: 6, bottom: 28 },
    xAxis: { type: "category", data: labels, ...axisStyle, axisLabel: { color: "#a3bad7", fontSize: 11, interval: 0 } },
    yAxis: { type: "value", minInterval: 1, ...axisStyle, splitLine: splitLineStyle },
    series: [
      {
        type: "bar",
        name: "行程数",
        data: values,
        barMaxWidth: 28,
        itemStyle: { color: gradient(color), borderRadius: [4, 4, 0, 0] },
        label: { show: true, position: "top", color: "#cbdcf7" },
      },
    ],
  };
}

function trend(labels: string[], totals: ReturnType<typeof getStats>[]): EChartsCoreOption {
  return {
    color: ["#5196ff", "#31e5d1"],
    tooltip: getBaseTooltip(),
    legend: { top: 4, left: 0, textStyle: { color: "#bfcde3" }, itemGap: 24, itemWidth: 15, itemHeight: 9 },
    grid: { top: 65, bottom: 28, left: 39, right: 55 },
    xAxis: { type: "category", data: labels, ...axisStyle },
    yAxis: [
      { type: "value", ...axisStyle, minInterval: 1, splitLine: splitLineStyle },
      { type: "value", ...axisStyle, splitLine: { show: false } },
    ],
    series: [
      {
        name: "出行次数",
        type: "bar",
        data: totals.map((t) => t.totalTrips),
        barMaxWidth: 26,
        itemStyle: { borderRadius: [4, 4, 0, 0], color: gradient("#488fff") },
      },
      {
        name: "票价支出（元）",
        type: "line",
        smooth: 0.28,
        symbol: "circle",
        symbolSize: 7,
        yAxisIndex: 1,
        data: totals.map((t) => Number(t.totalFare.toFixed(2))),
        lineStyle: { width: 3, shadowBlur: 10, shadowColor: "#21dcc980" },
        itemStyle: { borderColor: "#103544", borderWidth: 1 },
        areaStyle: { color: gradient("#20e7c9"), opacity: 0.12 },
      },
    ],
  };
}

function DistributionRing({ points, onSelect }: { points: ChartPoint[]; onSelect: (label: string) => void }) {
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
        <EChart vector option={option} onChartClick={(p) => onSelect(String(p.name))} />
        <div className="ring-total">
          <strong>{total}</strong>总行程
        </div>
      </div>
      <div className="ring-legend">
        {points.map((point, i) => (
          <button key={point.label} onClick={() => onSelect(point.label)}>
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

function Metric({
  icon,
  label,
  value,
  note,
  values,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  note: string;
  values: number[];
  onClick: () => void;
}) {
  const max = Math.max(...values, 1);
  const points = values
    .map((v, i) => [(i * 108) / Math.max(values.length - 1, 1), 36 - (32 * v) / max].join(","))
    .join(" ");
  const id = React.useId();
  return (
    <button className="rail-metric" onClick={onClick}>
      <span>
        {icon}
        {label}
      </span>
      <strong>{value}</strong>
      <small>{note}</small>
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
    </button>
  );
}

function ActivityGrid({
  records,
  open,
}: {
  records: TravelRecord[];
  open: (title: string, rows: TravelRecord[]) => void;
}) {
  const [hours, week] = dimensions;
  const cells = hours.labels.map((_, h) =>
    week.labels.map((_, d) => records.filter((r) => hours.index(r) === h && week.index(r) === d)),
  );
  const max = Math.max(1, ...cells.flat().map((rows) => rows.length));
  return (
    <section className="panel dashboard-wide">
      <ChartHead title="出发热力图" desc="颜色越深，出发次数越多" />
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
                    background: rows.length ? "hsl(215 85% " + (78 - ratio * 40) + "%)" : "#192a43",
                    color: !rows.length ? "#7587a3" : ratio > 0.45 ? "white" : "#071936",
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
