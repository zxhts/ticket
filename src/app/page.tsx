import Overview from "./Overview";
import AdminShell from "@/src/frontend/components/AdminShell";
import { readRecords } from "@/src/backend/lib/recordStore";
import { readFlights } from "@/src/backend/lib/flightStore";
import { stationCityMap } from "@/src/frontend/utils/stationCities";
import cities from "../../public/maps/cities/index.json";
import { airportName } from "./flights/flights";

export const dynamic = "force-dynamic";
const aliases = Object.keys(cities).sort((a, b) => b.length - a.length);
function city(name: string) {
  return stationCityMap[name] ?? aliases.find((a) => name.startsWith(a));
}

export default async function Home() {
  const [rail, air] = await Promise.all([readRecords(), readFlights()]);
  const endpoints = (from: string, to: string) =>
    Array.from(new Set([city(from), city(to)].filter((n): n is string => !!n)));
  const trips = [
    ...rail.map(({ id, date, train, from, to, seat, seatNo, fare }) => ({
      id,
      date,
      code: train,
      from,
      to,
      fare,
      category: seat,
      seatNo,
      air: false as const,
      cities: endpoints(from, to),
    })),
    ...air.map((f) => ({
      ...f,
      date: f.date + " " + f.departure,
      code: f.number,
      category: f.cabin,
      seatNo: f.seat,
      air: true as const,
      cities: endpoints(airportName(f.from), airportName(f.to)),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <AdminShell active="home" title="出行总览" description="个人出行档案">
      <Overview records={trips} />
    </AdminShell>
  );
}
