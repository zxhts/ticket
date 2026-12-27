import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Flight } from "@/src/app/flights/flights";
import { airportAreas } from "@/src/frontend/utils/routePoints";
import cityIndex from "../../../public/maps/cities/index.json";

const directory = join(process.cwd(), ".data", "flights");
const cities = Object.entries(cityIndex).sort(([a], [b]) => b.length - a.length);

async function cityPoint(airport: string): Promise<[number, number] | undefined> {
  const name = airport.replace(/ T\d+$/, "");
  if (Object.hasOwn(airportAreas, name)) return;
  const city = cities.find(([alias]) => name.startsWith(alias))?.[1];
  if (!city) return;
  const map = await readFile(join(process.cwd(), "public", city.file), "utf8");
  return JSON.parse(map).features[0]?.properties.center;
}

export async function readAddedFlights(): Promise<Flight[]> {
  const files = await readdir(directory).catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return [];
    throw err;
  });
  return Promise.all(
    files.filter((f) => f.endsWith(".json")).map(async (f) => JSON.parse(await readFile(join(directory, f), "utf8"))),
  );
}

export async function saveFlight(flight: Flight) {
  const [fromPoint, toPoint] = await Promise.all([cityPoint(flight.from), cityPoint(flight.to)]);
  const saved = { ...flight, fromPoint, toPoint };
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, flight.date + "-" + flight.number + ".json"), JSON.stringify(saved, null, 2), {
    flag: "wx",
  });
  return saved;
}
