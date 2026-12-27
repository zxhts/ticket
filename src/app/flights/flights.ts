// 航旅纵横截图中的累计值，未提供每一程的实际飞行时长和里程。
export const totals = { minutes: 23 * 60 + 49, km: 16704 };

export type Flight = {
  fare?: number;
  cabin?: string;
  seat?: string;
  km?: number;
  fromPoint?: [number, number];
  toPoint?: [number, number];
  date: string;
  airline: string;
  number: string;
  departure: string;
  from: string;
  arrival: string;
  to: string;
};

export const flights: Flight[] = [
  {
    date: "2026-09-15",
    airline: "首都航空",
    number: "JD5112",
    departure: "11:30",
    from: "西双版纳嘎洒 T1",
    arrival: "15:05",
    to: "北京大兴",
  },
  {
    date: "2026-09-11",
    airline: "东方航空",
    number: "MU5714",
    departure: "13:55",
    from: "北京大兴",
    arrival: "17:55",
    to: "西双版纳嘎洒",
  },
  {
    date: "2026-02-12",
    airline: "首都航空",
    number: "JD5756",
    departure: "12:05",
    from: "重庆江北 T3",
    arrival: "14:25",
    to: "北京大兴",
  },
  {
    date: "2026-02-07",
    airline: "春秋航空",
    number: "9C8063",
    departure: "08:15",
    from: "石家庄正定",
    arrival: "10:40",
    to: "绵阳南郊",
  },
  {
    date: "2025-01-31",
    airline: "华夏航空",
    number: "G52743",
    departure: "17:40",
    from: "石家庄正定 T2",
    arrival: "18:45",
    to: "承德普宁",
  },
  {
    date: "2023-10-16",
    airline: "天津航空",
    number: "GS7856",
    departure: "13:15",
    from: "昆明长水",
    arrival: "16:30",
    to: "天津滨海 T2",
  },
  {
    date: "2023-10-11",
    airline: "西藏航空",
    number: "TV9834",
    departure: "09:55",
    from: "长沙黄花 T1",
    arrival: "12:15",
    to: "丽江三义",
  },
  {
    date: "2020-01-11",
    airline: "中国联合航空",
    number: "KN2215",
    departure: "17:25",
    from: "天津滨海 T2",
    arrival: "19:50",
    to: "上海浦东 T1",
  },
  {
    date: "2018-11-27",
    airline: "山东航空",
    number: "SC4757",
    departure: "17:15",
    from: "福州长乐",
    arrival: "20:20",
    to: "北京首都 T3",
  },
  {
    date: "2018-11-13",
    airline: "厦门航空",
    number: "MF8120",
    departure: "19:55",
    from: "北京首都 T2",
    arrival: "22:45",
    to: "福州长乐",
  },
];

function minutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function elapsedMinutes(f: Flight) {
  return (minutes(f.arrival) - minutes(f.departure) + 1440) % 1440;
}
export function airportName(name: string) {
  return name.replace(/ T\d+$/, "");
}

export type FlightRecord = Flight & { id: string };
export const imported = flights.map((f) => ({ ...f, id: "import-" + f.date + "-" + f.number }));

// The imported totals are only valid for the complete set of original legs.
export function flightTotals(rows: FlightRecord[]) {
  const byId = new Map(rows.map((f) => [f.id, f]));
  const intact = imported.every((f) => {
    const row = byId.get(f.id);
    return row && airportName(row.from) === airportName(f.from) && airportName(row.to) === airportName(f.to);
  });
  const useDuration = intact && imported.every((f) => elapsedMinutes(byId.get(f.id)!) === elapsedMinutes(f));
  const useDistance = intact && imported.every((f) => !byId.get(f.id)?.km);
  let minutes = useDuration ? totals.minutes : 0;
  let km = useDistance ? totals.km : 0;
  let missingKm = 0;
  for (const row of rows) {
    const historical = row.id.startsWith("import-");
    if (!historical || !useDuration) minutes += elapsedMinutes(row);
    if (!historical || !useDistance) {
      if (row.km) km += row.km;
      else missingKm++;
    }
  }
  return { minutes, km, missingKm, useDuration };
}

export const cabins = ["经济舱", "超级经济舱", "公务舱", "头等舱", "其他"] as const;

const currency = new Intl.NumberFormat("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function flightFare(value?: number) {
  return value === undefined ? "未填写" : "¥" + currency.format(value);
}
