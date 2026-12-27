"use client";
import { AppstoreOutlined, SendOutlined, ProfileOutlined, PrinterOutlined } from "@ant-design/icons";
import { JumpMenu } from "./ViewTools";
import { HomeOutlined } from "@ant-design/icons";
import Link from "next/link";

type Props = {
  active: "home" | "statistics" | "records" | "flights" | "flight-records";
  title: string;
  description: string;
  children: React.ReactNode;
};

const navItems = [
  { key: "home", href: "/", label: "总览", icon: <HomeOutlined /> },
  { key: "statistics", href: "/statistics", label: "火车看板", icon: <AppstoreOutlined /> },
  { key: "records", href: "/records", label: "火车行程", icon: <ProfileOutlined /> },
  { key: "flights", href: "/flights", label: "飞行看板", icon: <SendOutlined /> },
  { key: "flight-records", href: "/flights/records", label: "飞行行程", icon: <ProfileOutlined /> },
] as const;

export default function AdminShell({ active, title, description, children }: Props) {
  return (
    <div data-page={active} className={active === "records" ? "rail-records" : "rail-dashboard"}>
      <header className="rail-header">
        <div className="rail-inner">
          <h1>
            <img src="/favicon.svg" width="35" height="35" alt="" />
            个人行程档案
          </h1>
          <nav aria-label="主导航">
            {navItems.map((item) => (
              <Link key={item.key} href={item.href} aria-current={active === item.key ? "page" : undefined}>
                {item.icon}
                {item.label}
              </Link>
            ))}
          </nav>
          <span className="rail-id">
            {active === "home" ? "ALL" : active.startsWith("flight") ? "AIR" : "RAIL"} / PERSONAL
          </span>
        </div>
      </header>
      <main className="rail-inner">
        {active === "records" && (
          <header className="rail-hero">
            <div>
              <small>RAIL RECORDS</small>
              <h2>{title}</h2>
              <p>{description}</p>
            </div>
            <button type="button" className="primary-btn" onClick={() => window.print()}>
              <PrinterOutlined />
              打印车票
            </button>
          </header>
        )}
        {children}
      </main>
      {active !== "home" && <JumpMenu />}
    </div>
  );
}
