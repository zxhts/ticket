export const chartFont = 'Inter, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';

export const palette = {
  blue: "#588cec",
  teal: "#38c6bd",
  violet: "#9986df",
  amber: "#eab469",
  axis: "#a3b9d6",
  label: "#c7d7ef",
  value: "#d2e0f3",
};

export const chartColors = [
  palette.blue,
  palette.teal,
  palette.violet,
  palette.amber,
  "#dc7fa6",
  "#62b8e5",
  "#a2c56c",
  "#e5856c",
  "#a4b6d6",
  "#60c490",
  "#cf8ee4",
  "#c6b675",
];

export const chartTheme = {
  color: chartColors,
  textStyle: { fontFamily: chartFont, color: palette.label, fontSize: 13 },
  animation: false,
};

export const chartTooltip = {
  confine: true,
  backgroundColor: "#0d1d34",
  borderColor: "#365880",
  borderWidth: 1,
  textStyle: { fontFamily: chartFont, color: "#e2efff", fontSize: 13 },
};
