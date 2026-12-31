"use client";

import { useLayoutEffect, useRef, useState } from "react";
import "./accent.css";

const standard = "#1F54C4";
const key = "briefready.accent";
const presets = {
  Coral: "#E35352", Grove: "#08634F", Rose: "#D91E72", Berry: "#B91656", Iris: "#7739CE",
  Indigo: "#4F46E5", Cobalt: standard, Teal: "#0B9186", Amber: "#DB7900", Slate: "#475569",
};

function parseColor(input: string) {
  const digits = input.trim().replace(/^#/, "");
  return /^[a-f\d]{6}$/i.test(digits) ? "#" + digits.toUpperCase() : null;
}

// Preserve the chosen swatch. Darken only the action shade for white labels and pale surfaces.
function actionShade(hex: string) {
  let rgb = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
  function luminance() {
    const [r, g, b] = rgb.map(channel => {
      const v = channel / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  while (luminance() > 0.13) rgb = rgb.map(value => Math.floor(value * 0.94));
  return "#" + rgb.map(value => value.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function applyColor(color: string) {
  const root = document.documentElement;
  if (color === standard) {
    delete root.dataset.accent;
    root.style.removeProperty("--chosen");
    root.style.removeProperty("--action");
  } else {
    root.dataset.accent = color;
    root.style.setProperty("--chosen", color);
    root.style.setProperty("--action", actionShade(color));
  }
}

export default function AccentPicker() {
  const [color, setColor] = useState(standard);
  const [draft, setDraft] = useState(standard);
  const [temporary, setTemporary] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    let current = document.documentElement.dataset.accent ?? standard;
    try {
      current = parseColor(localStorage.getItem(key) ?? "") ?? current;
    } catch { setTemporary(true); }
    applyColor(current);
    setColor(current);
    setDraft(current);
  }, []);

  function choose(value: string) {
    applyColor(value);
    setColor(value);
    setDraft(value);
    try {
      if (value === standard) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      setTemporary(false);
    } catch { setTemporary(true); }
  }

  const valid = parseColor(draft);
  return <div className="accent-picker">
    <button type="button" className="accent-toggle" aria-label="Accent color" title="Accent color"
      ref={trigger} popoverTarget="accent-menu" onClick={() => {
        setDraft(color);
        if (trigger.current && panel.current) {
          const rect = trigger.current.getBoundingClientRect();
          panel.current.style.setProperty("--menu-top", Math.max(8, rect.bottom + 10) + "px");
          panel.current.style.setProperty("--menu-right", (window.innerWidth - rect.right) + "px");
        }
      }}>
      <span style={{backgroundColor:color}}/>
    </button>
    <div ref={panel} className="accent-menu" popover="auto" id="accent-menu" role="group" aria-labelledby="accent-title">
      <div className="accent-title">
        <h2 id="accent-title">Accent color</h2>
        <button type="button" onClick={() => choose(standard)}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/></svg>
          Reset
        </button>
      </div>
      <div className="accent-grid">
        {Object.entries(presets).map(([name, hex]) =>
          <button type="button" key={hex} aria-label={name} title={name} aria-pressed={hex===color}
            style={{backgroundColor:hex}} onClick={() => choose(hex)}>
            {hex===color && <svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeLinecap="round"><path d="m4 12 5 5 11-11"/></svg>}
          </button>)}
      </div>
      <div className="accent-value">
        <input type="color" aria-label="Choose custom color" value={color} onChange={e=>choose(e.target.value.toUpperCase())}/>
        <input type="text" aria-label="Hex color" value={draft} spellCheck={false} autoComplete="off"
          aria-invalid={!valid} aria-describedby="accent-note"
          onChange={e=>{
            const next = e.target.value;
            const parsed = parseColor(next);
            if (parsed) choose(parsed);
            else setDraft(next);
          }}
          onKeyDown={e=>{if(e.key==="Enter" && valid) panel.current?.hidePopover();}}/>
        <span>HEX</span>
      </div>
      <p id="accent-note" aria-live="polite">{!valid ? "Enter six hex digits, like #08634F." :
        temporary ? "This color will last until you refresh." :
        actionShade(color)!==color ? "A darker shade keeps buttons and text readable." :
        "Applies to buttons, links and backgrounds on this browser."}</p>
    </div>
  </div>;
}
