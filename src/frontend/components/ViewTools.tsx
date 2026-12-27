"use client";
import { useState, useEffect, useRef } from "react";
import { FullscreenOutlined, FullscreenExitOutlined, UpOutlined, MenuOutlined, DownOutlined } from "@ant-design/icons";

export function MapSize() {
  const [large, setLarge] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!large) return;
    const stage = ref.current!.closest(".travel-map-stage")!;
    stage.classList.add("map-expanded");
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector('.ant-modal-wrap:not([style*="display: none"])')) {
        e.stopPropagation();
        setLarge(false);
      }
    }
    window.addEventListener("keydown", escape, true);
    return () => {
      stage.classList.remove("map-expanded");
      window.removeEventListener("keydown", escape, true);
    };
  }, [large]);
  const title = large ? "退出全屏" : "地图全屏";
  return (
    <button type="button" title={title} aria-label={title} ref={ref} onClick={() => setLarge(!large)}>
      {large ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
    </button>
  );
}

export function ChartGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const [expanded, setExpanded] = useState(true);
  return (
    <div className="dashboard-wide chart-group" data-jump={title}>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {title}
        <DownOutlined rotate={expanded ? 180 : 0} />
      </button>
      {expanded && children}
    </div>
  );
}

export function JumpMenu() {
  const [items, setItems] = useState<HTMLElement[]>([]);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function close(e: Event) {
      if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false;
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return (
    <div className="jump-menu">
      <details
        ref={ref}
        onToggle={(e) => {
          if (e.currentTarget.open) setItems(Array.from(document.querySelectorAll<HTMLElement>("main [data-jump]")));
        }}
      >
        <summary aria-label="页面目录" title="页面目录">
          <MenuOutlined />
        </summary>
        <div>
          {items.map((item) => (
            <button
              key={item.dataset.jump}
              onClick={() => {
                ref.current!.open = false;
                item.scrollIntoView({ block: "start" });
              }}
            >
              {item.dataset.jump}
            </button>
          ))}
        </div>
      </details>
      <button title="返回顶部" aria-label="返回顶部" onClick={() => window.scrollTo(0, 0)}>
        <UpOutlined />
      </button>
    </div>
  );
}
