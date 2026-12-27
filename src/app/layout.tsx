import type { Metadata } from "next";
import "antd/dist/reset.css";
import "@/src/frontend/styles/styles.less";
import AppProviders from "@/src/frontend/components/AppProviders";

export const metadata: Metadata = {
  title: "个人行程档案 · 出行总览",
  description: "查看铁路与飞行行程、票券和出行统计",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
