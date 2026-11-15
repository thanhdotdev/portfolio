"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";

type RulerSection = { id: string; label: string };
const noSections: readonly RulerSection[] = [];

const ticks = Array.from({ length: 101 }, (_, index) => index);

function pointerPercent(event: PointerEvent<HTMLInputElement>) {
  const { top, height } = event.currentTarget.getBoundingClientRect();
  return Math.max(0, Math.min(100, (event.clientY - top) / height * 100));
}

function scrollToPercent(percent: number, animate = false) {
  const root = document.documentElement;
  window.scrollTo({
    top: (root.scrollHeight - root.clientHeight) * percent / 100,
    behavior: animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant",
  });
}

function RulerTicks() {
  return ticks.map((tick) => (
    <span key={tick} style={{ "--tick": tick / 100 } as CSSProperties} className={tick % 5 === 0 ? "ruler-tick ruler-tick-major" : "ruler-tick"}>
      {tick % 5 === 0 && <span>{tick}</span>}
    </span>
  ));
}

export function ScrollRuler({ sections = noSections }: { sections?: readonly RulerSection[] }) {
  const ruler = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const scrubber = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLSpanElement>(null);
  const gesture = useRef<{ start: number; dragging: boolean } | null>(null);
  const sectionList = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(sections[0]?.id);
  const [positions, setPositions] = useState<number[]>([]);

  useEffect(() => {
    const element = ruler.current;
    const label = readout.current;
    const input = scrubber.current;
    const list = sectionList.current;
    if (!element || !label || !input) return;

    const targets = sections.map(({ id }) => document.getElementById(id));
    const root = document.documentElement;
    let frame = 0;
    let travel = 0;
    let height = 0;
    let viewport = 0;
    let starts: number[] = [];
    let activeId = "";
    const items = Array.from(list?.querySelectorAll("li") ?? []);

    const update = () => {
      frame = 0;
      const scroll = window.scrollY;
      const progress = travel ? Math.max(0, Math.min(100, scroll / travel * 100)) : 0;
      element.style.setProperty("--ruler-progress", `${progress}%`);
      element.style.setProperty("--ruler-offset", `${scroll * height / (viewport || 1)}px`);
      for (const [index, item] of items.entries()) {
        const lower = 14 + index * 23;
        const upper = height - 14 - (sections.length - 1 - index) * 23;
        const position = Math.max(lower, Math.min(upper, (starts[index] - scroll) * height / (viewport || 1)));
        item.style.setProperty("--section-live", `${position}px`);
      }
      const percent = String(Math.round(progress));
      element.style.setProperty("--ruler-window-progress", String(progress / 100));
      if (label.textContent !== `${percent}%`) label.textContent = `${percent}%`;
      if (input.value !== percent) input.value = percent;
      if (!items.length) return;

      // Follow the reading position, including short sections near the end.
      const index = travel > 0 && scroll >= travel - 2
        ? sections.length - 1
        : starts.findLastIndex((top) => top <= scroll + Math.min(180, root.clientHeight * .35));
      const next = sections[Math.max(0, index)]?.id ?? "";
      if (next !== activeId) {
        activeId = next;
        setActive(next);
      }
    };

    const measure = () => {
      viewport = root.clientHeight;
      height = element.clientHeight;
      element.style.setProperty("--ruler-track-height", `${height}px`);
      travel = Math.max(0, root.scrollHeight - viewport);
      input.disabled = travel === 0;
      const visibleRatio = viewport / (root.scrollHeight || 1);
      element.style.setProperty("--ruler-window-ratio", String(visibleRatio));
      element.style.setProperty("--ruler-tape-height", `${height / (visibleRatio || 1)}px`);
      schedule();
      if (!items.length) return;

      starts = targets.map((target) => target ? target.getBoundingClientRect().top + window.scrollY : Infinity);
      const scrollPadding = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
      const gap = height ? Math.min(20, 36 / height * 100) : 0;
      const stops = starts.map((top) => travel ? Math.min(100, Math.max(0, (top - scrollPadding) / travel * 100)) : 0);
      for (let index = stops.length - 2; index >= 0; index--) {
        stops[index] = Math.min(stops[index], stops[index + 1] - gap);
      }
      for (let index = 0; index < stops.length; index++) {
        stops[index] = Math.max(stops[index], index * gap);
      }
      setPositions(stops);
    };

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    const resize = new ResizeObserver(measure);
    resize.observe(document.body);
    resize.observe(element);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    measure();

    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(frame);
    };
  }, [sections]);

  function movePointer(event: PointerEvent<HTMLInputElement>) {
    const percent = pointerPercent(event);
    const current = gesture.current;
    if (current && (current.dragging || Math.abs(event.clientY - current.start) >= 4)) {
      current.dragging = true;
      scrollToPercent(percent);
    }

    const marker = preview.current;
    if (!marker || event.pointerType === "touch") return;
    marker.style.top = `clamp(18px, ${percent}%, calc(100% - 8px))`;
    marker.textContent = `${Math.round(percent)}%`;
    // The current-position marker already gives the same reading in this range.
    marker.hidden = Math.abs(percent - event.currentTarget.valueAsNumber) < 3;
  }

  return (
    <div ref={ruler} className="scroll-ruler" role={sections.length ? "navigation" : undefined} aria-label={sections.length ? "Các mục trên trang" : undefined}>
      <div className="ruler-scale" aria-hidden="true">
        <div className="ruler-tape"><RulerTicks /></div>
        <span className="ruler-window" />
        <span className="ruler-cursor"><span ref={readout}>0%</span></span>
        <span className="ruler-preview" ref={preview} hidden />
      </div>
      <input
        ref={scrubber}
        className="ruler-scrubber"
        type="range"
        aria-label="Vị trí cuộn trên trang (%)"
        min={0}
        max={100}
        defaultValue={0}
        onChange={(event) => scrollToPercent(event.currentTarget.valueAsNumber)}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.focus({ preventScroll: true });
          event.currentTarget.setPointerCapture(event.pointerId);
          gesture.current = { start: event.clientY, dragging: false };
        }}
        onPointerMove={movePointer}
        onPointerUp={(event) => {
          const current = gesture.current;
          if (!current) return;
          gesture.current = null;
          scrollToPercent(pointerPercent(event), !current.dragging);
          if (preview.current) preview.current.hidden = true;
        }}
        onLostPointerCapture={() => { gesture.current = null; }}
        onPointerLeave={() => { if (preview.current) preview.current.hidden = true; }}
      />
      {sections.length > 0 && (
        <ul className="ruler-sections" ref={sectionList}>
          {sections.map(({ id, label }, index) => (
            <li key={id} style={{ "--section-overview": `${positions[index] ?? index * 100 / Math.max(1, sections.length - 1)}%` } as CSSProperties}>
              <a href={`#${id}`} aria-current={active === id ? "location" : undefined}>{label}</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
