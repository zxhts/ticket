import AdminShell from "@/src/frontend/components/AdminShell";
import { readFlights } from "@/src/backend/lib/flightStore";
import FlightLog from "../FlightLog";

export const metadata = { title: "飞行行程管理 · 个人行程档案", description: "管理航班与预览登机牌" };

export const dynamic = "force-dynamic";
export default async function FlightsPage() {
  return (
    <AdminShell active="flight-records" title="飞行行程管理" description={metadata.description}>
      <FlightLog manage initial={await readFlights()} />
    </AdminShell>
  );
}
