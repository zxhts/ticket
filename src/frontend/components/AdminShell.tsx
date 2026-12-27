"use client";
import { AppstoreOutlined, SendOutlined, ProfileOutlined, PrinterOutlined } from "@ant-design/icons";
import Link from "next/link";

type Props = {
  active: "statistics" | "records" | "flights";
  title: string;
  description: string;
  children: React.ReactNode;
};

const navItems = [
  { key: "statistics", href: "/statistics", label: "统计看板", icon: <AppstoreOutlined /> },
  { key: "records", href: "/records", label: "行程管理", icon: <ProfileOutlined /> },
  { key: "flights", href: "/flights", label: "飞行行程", icon: <SendOutlined /> },
] as const;

export default function AdminShell({ active, title, description, children }: Props) {
  return (
    <div className={active === "records" ? "rail-records" : "rail-dashboard"}>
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
          <span className="rail-id">{active === "flights" ? "AIR" : "RAIL"} / PERSONAL</span>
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
    </div>
  );
}
