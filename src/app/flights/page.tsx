import AdminShell from "@/src/frontend/components/AdminShell";
import { readAddedFlights } from "@/src/backend/lib/flightStore";
import FlightLog from "./FlightLog";

export const metadata = { title: "飞行行程 · 个人行程档案", description: "查看历史航班、起降机场与累计飞行数据" };

export const dynamic = "force-dynamic";
export default async function FlightsPage() {
  return (
    <AdminShell active="flights" title="飞行行程" description={metadata.description}>
      <FlightLog initial={await readAddedFlights()} />
    </AdminShell>
  );
}
