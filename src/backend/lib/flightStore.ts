import { mkdir, rename, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { imported, type Flight, type FlightRecord } from "@/src/app/flights/flights";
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

async function readAddedFlights(): Promise<Flight[]> {
  const files = await readdir(directory).catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return [];
    throw err;
  });
  return Promise.all(
    files.filter((f) => f.endsWith(".json")).map(async (f) => JSON.parse(await readFile(join(directory, f), "utf8"))),
  );
}

const file = directory + ".json";

export async function readFlights(): Promise<FlightRecord[]> {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    const legacy = await readAddedFlights();
    return [...imported, ...legacy.map((f) => ({ ...f, id: "legacy-" + f.date + "-" + f.number }))];
  }
}

// Serialize read-modify-write operations in the local Next server.
let pending = Promise.resolve();
export function changeFlight(id: string | null, flight: Flight | null) {
  const task = pending.then(async () => {
    const rows = await readFlights();
    const index = rows.findIndex((f) => f.id === id);
    if (id !== null && index < 0) return "missing";
    if (flight) {
      if (rows.some((f) => f.id !== id && f.date === flight.date && f.number === flight.number)) return "duplicate";
      const [fromPoint, toPoint] = await Promise.all([cityPoint(flight.from), cityPoint(flight.to)]);
      rows[index < 0 ? rows.length : index] = { ...flight, id: id ?? crypto.randomUUID(), fromPoint, toPoint };
    } else if (index >= 0) {
      rows.splice(index, 1);
    }
    await mkdir(join(process.cwd(), ".data"), { recursive: true });
    const temp = file + "." + crypto.randomUUID();
    await writeFile(temp, JSON.stringify(rows, null, 2));
    await rename(temp, file);
    return flight ? rows[index < 0 ? rows.length - 1 : index] : { deleted: true };
  });
  pending = task.then(
    () => {},
    () => {},
  );
  return task;
}
