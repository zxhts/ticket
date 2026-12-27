import type { ECharts } from "echarts/core";

// Keep ordinary page scrolling out of ECharts' wheel and drag handlers.
export function bindChartViewport(chart: ECharts, animated = false) {
  const element = chart.getDom();
  const controller = new AbortController();
  const { signal } = controller;
  const capture = { capture: true, passive: true, signal };
  const wheel = (e: Event) => {
    const { ctrlKey, metaKey } = e as WheelEvent;
    if (!ctrlKey && !metaKey) e.stopPropagation();
  };
  element.addEventListener("wheel", wheel, capture);
  element.addEventListener("mousewheel", wheel, capture);
  element.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length === 1) e.stopPropagation();
    },
    capture,
  );

  const size = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = element;
    if (clientWidth && clientHeight && (clientWidth !== chart.getWidth() || clientHeight !== chart.getHeight())) {
      chart.resize({ animation: { duration: 0 } });
    }
  });
  size.observe(element);
  signal.addEventListener("abort", () => size.disconnect());

  if (animated) {
    const animation = chart.getZr().animation;
    let visible = false;
    let timer: number | undefined;
    function update() {
      if (visible && !document.hidden && timer === undefined) animation.resume();
      else animation.pause();
    }
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    viewport.observe(element);
    document.addEventListener("visibilitychange", update, { signal });
    window.addEventListener(
      "scroll",
      () => {
        // A scroll can bring the map into view before the next intersection callback.
        if (timer === undefined) animation.pause();
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          timer = undefined;
          update();
        }, 140);
      },
      { capture: true, passive: true, signal },
    );
    signal.addEventListener("abort", () => {
      viewport.disconnect();
      window.clearTimeout(timer);
    });
  }
  return () => controller.abort();
}
