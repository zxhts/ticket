import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, "..");
const recordsPath = path.join(rootDir, "public/data/travel-records.json");
const cityIndexPath = path.join(rootDir, "public/maps/cities/index.json");
const mapPath = path.join(rootDir, "public/maps/china-mainland.json");
const outputDir = path.join(rootDir, "public/posters");
const svgPath = path.join(outputDir, "travel-data-poster.svg");
const pngPath = path.join(outputDir, "travel-data-poster.png");

const records = JSON.parse(await fs.readFile(recordsPath, "utf8"));
const cityIndex = JSON.parse(await fs.readFile(cityIndexPath, "utf8"));
const chinaMap = JSON.parse(await fs.readFile(mapPath, "utf8"));

const stationCityMap = {
  "北京": "北京", "北京北": "北京", "北京朝阳": "北京", "北京东": "北京", "北京丰台": "北京",
  "北京南": "北京", "北京通州": "北京", "北京西": "北京", "清河": "北京", "大兴机场": "北京",
  "通州西": "北京", "香港西九龙": "香港", "燕郊": "廊坊", "天津": "天津", "天津南": "天津",
  "天津西": "天津", "塘沽": "天津", "武清": "天津", "滨海": "天津", "秦皇岛": "秦皇岛",
  "北戴河": "秦皇岛", "承德": "承德", "承德南": "承德", "石家庄": "石家庄",
  "正定机场": "石家庄", "保定东": "保定", "高碑店东": "保定", "下花园北": "张家口",
  "张家口": "张家口", "西安": "西安", "临潼": "西安", "郑州东": "郑州", "商丘": "商丘",
  "永城北": "商丘", "亳州南": "亳州", "徐州东": "徐州", "南京南": "南京", "杭州东": "杭州",
  "上海虹桥": "上海", "成都东": "成都", "犀浦": "成都", "离堆公园": "成都", "绵阳": "绵阳",
  "重庆北": "重庆", "沙坪坝": "重庆", "奉节": "重庆", "哈尔滨": "哈尔滨",
  "哈尔滨西": "哈尔滨", "大连北": "大连", "长春西": "长春", "呼和浩特东": "呼和浩特",
  "昆明": "昆明", "大理": "大理", "青岛": "青岛", "泰安": "泰安", "菏泽": "菏泽",
  "长沙南": "长沙",
};

const cityCoordinates = {
  "北京": [116.4074, 39.9042], "天津": [117.2, 39.1333], "上海": [121.4737, 31.2304],
  "南京": [118.7969, 32.0603], "杭州": [120.1551, 30.2741], "成都": [104.0665, 30.5728],
  "重庆": [106.5516, 29.563], "西安": [108.9398, 34.3416], "郑州": [113.6254, 34.7466],
  "廊坊": [116.6838, 39.5383], "张家口": [114.8841, 40.8119], "石家庄": [114.5149, 38.0428],
  "保定": [115.4646, 38.8744], "秦皇岛": [119.6005, 39.9354], "承德": [117.9392, 40.9739],
  "商丘": [115.6564, 34.4142], "徐州": [117.2841, 34.2058], "哈尔滨": [126.6424, 45.756],
  "大连": [121.6147, 38.914], "长春": [125.3235, 43.8171], "呼和浩特": [111.7492, 40.8426],
  "昆明": [102.8332, 24.8797], "大理": [100.2676, 25.6065], "青岛": [120.3826, 36.0671],
  "泰安": [117.0876, 36.2009], "菏泽": [115.4807, 35.2336], "长沙": [112.9388, 28.2282],
  "绵阳": [104.6796, 31.4675], "亳州": [115.7786, 33.8446],
};

function getCityMeta(value) {
  const target = value.trim();
  if (!target) return null;
  if (cityIndex[target]) return cityIndex[target];
  return Object.entries(cityIndex)
    .filter(([alias]) => target.startsWith(alias) && alias.length >= 2)
    .sort((a, b) => b[0].length - a[0].length)[0]?.[1] ?? null;
}

function normalizeCity(station) {
  const trimmed = station.trim();
  if (stationCityMap[trimmed]) return stationCityMap[trimmed];
  const normalized = trimmed
    .replace(/(东|西|南|北|朝阳|丰台|通州|清河|机场|北站|南站|东站|西站)$/g, "")
    .replace(/站$/g, "") || trimmed;
  return getCityMeta(trimmed)?.alias || getCityMeta(normalized)?.alias || normalized;
}

function countBy(items, getKey) {
  const counts = new Map();
  for (const item of items) {
    const key = getKey(item);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"));
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const dates = records.map((record) => record.date).sort();
const firstRecord = [...records].sort((a, b) => a.date.localeCompare(b.date))[0];
const years = [...new Set(records.map((record) => record.date.slice(0, 4)))].sort();
const yearlyCounts = new Map(countBy(records, (record) => record.date.slice(0, 4)));
const yearSeries = years.map((year) => ({ year, count: yearlyCounts.get(year) || 0 }));
const routeCounts = countBy(records, (record) => `${record.from}→${record.to}`);
const seatCounts = countBy(records, (record) => record.seat);
const citySet = new Set(records.flatMap((record) => [normalizeCity(record.from), normalizeCity(record.to)]));
const totalFare = records.reduce((sum, record) => sum + record.fare, 0);
const uniqueRoutes = new Set(records.map((record) => `${record.from}→${record.to}`)).size;
const peakYear = [...yearSeries].sort((a, b) => b.count - a.count)[0];
const highestFare = [...records].sort((a, b) => b.fare - a.fare)[0];

const undirectedCityRoutes = countBy(records, (record) => {
  const pair = [normalizeCity(record.from), normalizeCity(record.to)].sort((a, b) => a.localeCompare(b, "zh-CN"));
  return pair.join("↔");
}).filter(([route]) => {
  const [from, to] = route.split("↔");
  return from !== to && cityCoordinates[from] && cityCoordinates[to];
});

const palette = {
  bg: "#05090D",
  paper: "#0B131A",
  ink: "#F3F7FA",
  muted: "#8EA2B0",
  line: "#233946",
  red: "#FF5A43",
  redDark: "#FF745F",
  green: "#2BD3A8",
  blue: "#4EA1FF",
  gold: "#F5C052",
  map: "#15323A",
  mapLine: "#3B626C",
};

const mapBox = { x: 470, y: 336, width: 680, height: 500 };
const geoBounds = { minLon: 73.2, maxLon: 135.1, minLat: 17.2, maxLat: 53.7 };

function project([lon, lat]) {
  const x = mapBox.x + ((lon - geoBounds.minLon) / (geoBounds.maxLon - geoBounds.minLon)) * mapBox.width;
  const y = mapBox.y + ((geoBounds.maxLat - lat) / (geoBounds.maxLat - geoBounds.minLat)) * mapBox.height;
  return [x, y];
}

function ringPath(ring) {
  return ring
    .filter((point) => Array.isArray(point) && point.length >= 2)
    .map((point, index) => {
      const [x, y] = project(point);
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ") + " Z";
}

function geometryPath(geometry) {
  if (!geometry?.coordinates) return "";
  if (geometry.type === "Polygon") return geometry.coordinates.map(ringPath).join(" ");
  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.flatMap((polygon) => polygon.map(ringPath)).join(" ");
  }
  return "";
}

const provincePaths = chinaMap.features
  .map((feature) => geometryPath(feature.geometry))
  .filter(Boolean)
  .map((d) => `<path d="${d}"/>`)
  .join("\n");

const routeArcs = undirectedCityRoutes.slice(0, 16).map(([route, count], index) => {
  const [from, to] = route.split("↔");
  const [x1, y1] = project(cityCoordinates[from]);
  const [x2, y2] = project(cityCoordinates[to]);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const distance = Math.hypot(dx, dy) || 1;
  const lift = Math.min(34, 8 + distance * 0.12) * (index % 2 === 0 ? 1 : -1);
  const cx = (x1 + x2) / 2 - (dy / distance) * lift;
  const cy = (y1 + y2) / 2 + (dx / distance) * lift;
  const width = Math.min(4.8, 1.2 + count / 10);
  return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${index < 4 ? palette.red : palette.blue}" stroke-width="${width.toFixed(1)}" opacity="${index < 4 ? 0.66 : 0.28}" stroke-linecap="round"/>`;
}).join("\n");

const cityDots = [...citySet]
  .filter((city) => cityCoordinates[city])
  .map((city) => {
    const [x, y] = project(cityCoordinates[city]);
    const emphasis = ["北京", "天津", "承德", "秦皇岛"].includes(city);
    return `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${emphasis ? 7 : 4.4}" fill="${emphasis ? palette.red : palette.green}" stroke="#fff" stroke-width="2"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${emphasis ? 12 : 8}" fill="none" stroke="${emphasis ? palette.red : palette.green}" opacity="0.2" stroke-width="2"/></g>`;
  })
  .join("\n");

const maxYearCount = Math.max(...yearSeries.map((item) => item.count));
const chart = { x: 72, y: 1155, width: 690, height: 146 };
const barGap = 9;
const barWidth = (chart.width - barGap * (yearSeries.length - 1)) / yearSeries.length;
const yearlyBars = yearSeries.map((item, index) => {
  const height = (item.count / maxYearCount) * chart.height;
  const x = chart.x + index * (barWidth + barGap);
  const y = chart.y + chart.height - height;
  const fill = item.year === peakYear.year ? palette.red : item.year === years.at(-1) ? palette.green : palette.ink;
  const label = index % 2 === 0 || index === yearSeries.length - 1
    ? `<text x="${(x + barWidth / 2).toFixed(1)}" y="${chart.y + chart.height + 28}" class="chart-year" text-anchor="middle">${item.year.slice(2)}</text>`
    : "";
  const value = item.year === peakYear.year
    ? `<text x="${(x + barWidth / 2).toFixed(1)}" y="${(y - 10).toFixed(1)}" class="chart-value" text-anchor="middle">${item.count}</text>`
    : "";
  return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${height.toFixed(1)}" rx="3" fill="${fill}" opacity="${item.year === peakYear.year || item.year === years.at(-1) ? 1 : 0.72}"/>${label}${value}`;
}).join("\n");

const topRoutes = routeCounts.slice(0, 3);
const routeRows = topRoutes.map(([route, count], index) => {
  const y = 1180 + index * 68;
  const trackWidth = 246;
  const barWidth = (count / topRoutes[0][1]) * trackWidth;
  return `<g>
    <text x="836" y="${y}" class="route-index">0${index + 1}</text>
    <text x="882" y="${y}" class="route-label">${escapeXml(route)}</text>
    <rect x="882" y="${y + 18}" width="${trackWidth}" height="5" rx="2.5" fill="${palette.line}"/>
    <rect x="882" y="${y + 18}" width="${barWidth.toFixed(1)}" height="5" rx="2.5" fill="${index === 0 ? palette.red : palette.green}"/>
    <text x="1128" y="${y}" class="route-count" text-anchor="end">${count} 次</text>
  </g>`;
}).join("\n");

const seatTotal = records.length;
const seatSummary = [
  { label: "二等座", count: seatCounts.find(([label]) => label === "二等座")?.[1] || 0, color: palette.blue },
  { label: "硬座", count: seatCounts.find(([label]) => label === "硬座")?.[1] || 0, color: palette.red },
];
const primarySeatCount = seatSummary.reduce((sum, item) => sum + item.count, 0);
seatSummary.push({ label: "其他", count: seatTotal - primarySeatCount, color: palette.gold });
let seatX = 72;
const seatBars = seatSummary.map((item) => {
  const width = 690 * (item.count / seatTotal);
  const element = `<rect x="${seatX.toFixed(1)}" y="1424" width="${width.toFixed(1)}" height="18" fill="${item.color}"/>`;
  seatX += width;
  return element;
}).join("\n");
const seatLegend = seatSummary.map((item, index) => {
  const x = 72 + index * 220;
  const pct = (item.count / seatTotal * 100).toFixed(1);
  return `<g><circle cx="${x + 6}" cy="1476" r="6" fill="${item.color}"/><text x="${x + 22}" y="1483" class="legend-label">${item.label} ${item.count} · ${pct}%</text></g>`;
}).join("\n");

const latestDate = dates.at(-1).slice(0, 10).replaceAll("-", ".");
const firstMonth = dates[0].slice(0, 7).replace("-", ".");
const latestMonth = dates.at(-1).slice(0, 7).replace("-", ".");

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600" viewBox="0 0 1200 1600">
  <defs>
    <linearGradient id="headerAccent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${palette.red}"/>
      <stop offset="0.48" stop-color="${palette.blue}"/>
      <stop offset="1" stop-color="${palette.green}"/>
    </linearGradient>
    <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="8" stdDeviation="18" flood-color="#39BDF8" flood-opacity="0.12"/>
    </filter>
    <pattern id="techGrid" width="50" height="50" patternUnits="userSpaceOnUse">
      <path d="M50 0H0V50" fill="none" stroke="#4EA1FF" stroke-width="1" opacity="0.08"/>
      <circle cx="0" cy="0" r="1.5" fill="#2BD3A8" opacity="0.18"/>
    </pattern>
    <clipPath id="ticketClip"><rect x="72" y="892" width="1056" height="154" rx="8"/></clipPath>
  </defs>
  <style>
    text { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif; fill: ${palette.ink}; }
    .eyebrow { font-size: 17px; font-weight: 750; fill: ${palette.green}; }
    .title { font-size: 78px; font-weight: 850; }
    .subtitle { font-size: 24px; font-weight: 450; fill: ${palette.muted}; }
    .hero-number { font-size: 126px; font-weight: 900; fill: ${palette.ink}; }
    .hero-unit { font-size: 28px; font-weight: 750; fill: ${palette.red}; }
    .hero-copy { font-size: 20px; font-weight: 500; fill: ${palette.muted}; }
    .metric-label { font-size: 17px; font-weight: 600; fill: ${palette.muted}; }
    .metric-value { font-size: 38px; font-weight: 850; }
    .ticket-label { font-size: 17px; font-weight: 650; fill: #AEB9C2; }
    .ticket-value { font-size: 38px; font-weight: 850; fill: #FFFFFF; }
    .section-kicker { font-size: 14px; font-weight: 800; fill: ${palette.green}; }
    .section-title { font-size: 30px; font-weight: 800; }
    .section-note { font-size: 16px; font-weight: 500; fill: ${palette.muted}; }
    .chart-year { font-size: 13px; font-weight: 650; fill: ${palette.muted}; }
    .chart-value { font-size: 16px; font-weight: 850; fill: ${palette.redDark}; }
    .route-index { font-size: 15px; font-weight: 850; fill: ${palette.red}; }
    .route-label { font-size: 18px; font-weight: 700; }
    .route-count { font-size: 15px; font-weight: 750; fill: ${palette.muted}; }
    .legend-label { font-size: 16px; font-weight: 650; fill: ${palette.muted}; }
    .small { font-size: 14px; font-weight: 600; fill: ${palette.muted}; }
    .map-label { font-size: 15px; font-weight: 750; fill: ${palette.ink}; }
    .terminal { font-size: 12px; font-weight: 750; fill: ${palette.blue}; }
  </style>

  <rect width="1200" height="1600" fill="${palette.bg}"/>
  <path d="M0 0 H1200 V14 H0 Z" fill="url(#headerAccent)"/>
  <g opacity="0.2" stroke="${palette.line}" stroke-width="1">
    ${Array.from({ length: 13 }, (_, index) => `<line x1="${index * 100}" y1="0" x2="${index * 100}" y2="1600"/>`).join("\n")}
  </g>
  <rect x="32" y="34" width="1136" height="1532" rx="12" fill="${palette.paper}" filter="url(#softShadow)"/>
  <rect x="32" y="34" width="1136" height="1532" rx="12" fill="url(#techGrid)"/>
  <g fill="none" stroke="${palette.blue}" stroke-width="2" opacity="0.8">
    <path d="M54 90V56H88 M1112 56H1146V90 M54 1510V1544H88 M1112 1544H1146V1510"/>
  </g>

  <g transform="translate(72 74)">
    <rect x="0" y="0" width="10" height="24" rx="2" fill="${palette.green}"/>
    <text x="27" y="19" class="eyebrow">CHINA BY RAIL · 个人铁路出行档案</text>
    <text x="0" y="108" class="title">在铁轨上，</text>
    <text x="0" y="197" class="title">丈量我的中国</text>
    <text x="0" y="244" class="subtitle">${firstMonth} — ${latestMonth} · 一份由 ${records.length} 张车票拼成的出行记录</text>
  </g>
  <g>
    <text x="1128" y="89" class="terminal" text-anchor="end">RAIL DATA SYSTEM // ONLINE</text>
    <text x="1128" y="112" class="terminal" text-anchor="end">NODE ${String(citySet.size).padStart(3, "0")} · ROUTE ${String(uniqueRoutes).padStart(3, "0")}</text>
    <circle cx="1108" cy="133" r="4" fill="${palette.green}"/>
    <text x="1097" y="137" class="small" text-anchor="end">DATA SYNCED</text>
  </g>

  <g transform="translate(70 388)">
    <text x="0" y="98" class="hero-number">${records.length}</text>
    <text x="8" y="139" class="hero-unit">次列车行程</text>
    <line x1="8" y1="173" x2="282" y2="173" stroke="${palette.line}" stroke-width="2"/>
    <text x="8" y="211" class="hero-copy">从 ${firstRecord.from} 出发</text>
    <text x="8" y="244" class="hero-copy">一路抵达 ${citySet.size} 座城市</text>
    <text x="8" y="277" class="hero-copy">跨越 ${years.length} 个自然年度</text>
    <g transform="translate(8 326)">
      <circle cx="8" cy="8" r="8" fill="${palette.red}"/>
      <text x="28" y="15" class="small">高频枢纽 / 热门线路</text>
      <circle cx="8" cy="44" r="8" fill="${palette.green}"/>
      <text x="28" y="51" class="small">已到访城市</text>
    </g>
  </g>

  <g fill="${palette.map}" stroke="${palette.mapLine}" stroke-width="1.2" stroke-linejoin="round">${provincePaths}</g>
  <g fill="none" stroke="${palette.blue}" stroke-width="1.5" opacity="0.65">
    <path d="M488 356h32 M488 356v32 M1132 356h-32 M1132 356v32 M488 818h32 M488 818v-32 M1132 818h-32 M1132 818v-32"/>
  </g>
  <g>${routeArcs}</g>
  <g>${cityDots}</g>
  <g>
    <line x1="872" y1="455" x2="919" y2="424" stroke="${palette.ink}" opacity="0.45"/>
    <rect x="918" y="405" width="84" height="34" rx="2" fill="#0E1B23" stroke="${palette.blue}"/>
    <text x="960" y="428" class="map-label" text-anchor="middle">北京 · 80</text>
  </g>
  <text x="1128" y="858" class="small" text-anchor="end">● 实际行程数据 · 线路为城市间示意</text>

  <g clip-path="url(#ticketClip)">
    <rect x="72" y="892" width="1056" height="154" rx="8" fill="#101E27" stroke="${palette.green}" stroke-width="1.5"/>
    <circle cx="72" cy="969" r="14" fill="${palette.paper}"/>
    <circle cx="1128" cy="969" r="14" fill="${palette.paper}"/>
    <path d="M337 910 V1028 M600 910 V1028 M863 910 V1028" stroke="#FFFFFF" opacity="0.16" stroke-dasharray="5 8"/>
    <g transform="translate(110 926)"><text y="28" class="ticket-value">${citySet.size}</text><text x="0" y="79" class="ticket-label">到访城市</text></g>
    <g transform="translate(377 926)"><text y="28" class="ticket-value">${uniqueRoutes}</text><text x="0" y="79" class="ticket-label">独立线路</text></g>
    <g transform="translate(640 926)"><text y="28" class="ticket-value">¥${totalFare.toLocaleString("zh-CN", { minimumFractionDigits: 1 })}</text><text x="0" y="79" class="ticket-label">累计票价</text></g>
    <g transform="translate(903 926)"><text y="28" class="ticket-value">${peakYear.count}</text><text x="0" y="79" class="ticket-label">${peakYear.year} 峰值行程</text></g>
  </g>

  <g>
    <text x="72" y="1091" class="section-kicker">YEARLY RHYTHM</text>
    <text x="72" y="1123" class="section-title">年度出行节奏</text>
    <text x="762" y="1120" class="section-note" text-anchor="end">${peakYear.year} 年达到峰值 · ${peakYear.count} 次</text>
    <line x1="72" y1="1302" x2="762" y2="1302" stroke="${palette.line}"/>
    ${yearlyBars}
  </g>

  <g>
    <text x="836" y="1091" class="section-kicker">TOP ROUTES</text>
    <text x="836" y="1123" class="section-title">三条高频线路</text>
    ${routeRows}
  </g>

  <g>
    <text x="72" y="1380" class="section-kicker">SEAT MIX</text>
    <text x="72" y="1413" class="section-title">座席构成</text>
    <clipPath id="seatClip"><rect x="72" y="1424" width="690" height="18" rx="9"/></clipPath>
    <g clip-path="url(#seatClip)">${seatBars}</g>
    ${seatLegend}
  </g>

  <g transform="translate(836 1360)">
    <text x="0" y="0" class="section-kicker">TICKET NOTE</text>
    <text x="0" y="42" style="font-size:24px;font-weight:800">最远的不只是路程，</text>
    <text x="0" y="77" style="font-size:24px;font-weight:800">也是被保存下来的时间。</text>
    <text x="0" y="120" class="small">单次最高票价 ¥${highestFare.fare.toFixed(1)}</text>
    <text x="0" y="147" class="small">${highestFare.from} → ${highestFare.to} · ${highestFare.train}</text>
  </g>

  <line x1="72" y1="1525" x2="1128" y2="1525" stroke="${palette.line}"/>
  <text x="72" y="1556" class="small">MY RAIL JOURNEY · 数据更新至 ${latestDate}</text>
  <text x="1128" y="1556" class="small" text-anchor="end">每一张票，都是一次抵达。</text>
</svg>`;

await fs.mkdir(outputDir, { recursive: true });
await fs.writeFile(svgPath, svg, "utf8");
await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(pngPath);

console.log(JSON.stringify({
  svg: svgPath,
  png: pngPath,
  width: 1200,
  height: 1600,
  records: records.length,
  cities: citySet.size,
  routes: uniqueRoutes,
  totalFare: Number(totalFare.toFixed(1)),
}, null, 2));
