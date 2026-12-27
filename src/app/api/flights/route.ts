import { flights } from "@/src/app/flights/flights";
import { saveFlight } from "@/src/backend/lib/flightStore";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const text = (key: string) => (typeof body?.[key] === "string" ? body[key].trim() : "");
  const date = text("date"),
    airline = text("airline"),
    number = text("number").replace(/\s/g, "").toUpperCase();
  const departure = text("departure"),
    arrival = text("arrival");
  const airport = (key: string) => text(key).replace(/\s*[tT](\d+)$/, " T$1");
  const from = airport("from"),
    to = airport("to");
  const km = body?.km;
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  const error = (message: string, status = 400) => Response.json({ message }, { status });
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    return error("请填写有效的出发日期");
  if (!/^[A-Z0-9]{2,3}\d{1,4}[A-Z]?$/.test(number)) return error("请检查航班号，例如 MU5714");
  if ([airline, from, to].some((v) => !v || v.length > 60 || /[→\n]/.test(v))) return error("请检查航司和机场名称");
  if (from.replace(/ T\d+$/, "") === to.replace(/ T\d+$/, "")) return error("出发和到达机场不能相同");
  if (!time.test(departure) || !time.test(arrival) || departure === arrival) return error("请检查起降时间");
  if (km !== undefined && (!Number.isSafeInteger(km) || km <= 0 || km > 50000))
    return error("里程应为 1 到 50000 之间的整数");
  const duplicate = () => error("当天该航班已存在，请勿重复添加", 409);
  if (flights.some((f) => f.date === date && f.number === number)) return duplicate();
  try {
    const saved = await saveFlight({ date, airline, number, from, to, departure, arrival, km });
    return Response.json(saved, { status: 201 });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return duplicate();
    return error("航班保存失败，请稍后重试", 500);
  }
}
