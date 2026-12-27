"use client";

import { ConfigProvider, theme, type ThemeConfig } from "antd";
import zhCN from "antd/locale/zh_CN";
import dayjs from "dayjs";
import "dayjs/locale/zh-cn";

dayjs.locale("zh-cn");

const railTheme: ThemeConfig = {
  algorithm: theme.darkAlgorithm,
  token: {
    colorPrimary: "#549cff",
    colorBgContainer: "#0b162a",
    colorBgElevated: "#101c31",
    colorBgMask: "rgba(2, 7, 18, 0.72)",
    colorBorder: "#304766",
    colorSplit: "#263c5a",
    colorText: "#edf5ff",
    colorTextSecondary: "#b2c5e1",
    colorTextPlaceholder: "#839ab9",
    borderRadius: 8,
    borderRadiusLG: 14,
    controlHeight: 38,
    fontFamily: 'Inter, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
  },
  components: {
    Modal: { headerBg: "transparent", contentBg: "#101c31", titleFontSize: 18 },
    DatePicker: { activeBg: "#0b162a", hoverBg: "#10213b", cellActiveWithRangeBg: "#24477b" },
  },
};

export default function AppProviders({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ConfigProvider locale={zhCN} theme={railTheme}>
      {children}
    </ConfigProvider>
  );
}
