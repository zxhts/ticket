import { cabins, type Flight } from "@/src/app/flights/flights";
import { changeFlight } from "@/src/backend/lib/flightStore";

async function handle(request: Request) {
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
  const id = request.method === "POST" ? null : text("id");
  if (id === "") return error("缺少航班标识");
  if (request.method === "DELETE") return persist(null);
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
  const fare = body?.fare;
  const cabin = text("cabin") || undefined;
  const seat = text("seat").toUpperCase() || undefined;
  if (fare !== undefined && (typeof fare !== "number" || !/^\d{1,8}(\.\d{1,2})?$/.test(String(fare))))
    return error("票价须为非负金额，最多 8 位整数、2 位小数");
  if (cabin && !cabins.some((name) => name === cabin)) return error("请选择有效舱位");
  if (seat && !/^[A-Z0-9]{1,8}$/.test(seat)) return error("座位号请填写字母和数字，例如 12A");
  return persist({ date, airline, number, from, to, departure, arrival, km, fare, cabin, seat });

  async function persist(flight: Flight | null) {
    try {
      const result = await changeFlight(id, flight);
      if (result === "missing") return error("该航班已不存在，请刷新页面", 404);
      if (result === "duplicate") return error("当天该航班已存在", 409);
      return Response.json(result, { status: id ? 200 : 201 });
    } catch {
      return error("航班变更失败，请稍后重试", 500);
    }
  }
}
export { handle as POST, handle as PUT, handle as DELETE };
