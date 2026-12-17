"use client";
import { useEffect, useState } from "react";
import { Icon } from "./Icons";

const KEY = "nav-collapsed";
/** Desktop only (hidden by CSS on phones). The saved choice is applied before paint by the inline script in the layout. */
export function NavToggle() {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => setCollapsed(document.documentElement.dataset.nav === "collapsed"), []);
  function flip() {
    const next = !collapsed;
    setCollapsed(next);
    document.documentElement.dataset.nav = next ? "collapsed" : "";
    try { localStorage.setItem(KEY, next ? "1" : "0"); } catch { /* private mode: choice just is not remembered */ }
  }
  return (
    <button type="button" className="nav-toggle secondary" onClick={flip} aria-expanded={!collapsed} aria-label={collapsed ? "Expand side bar" : "Collapse side bar"}>
      <Icon name={collapsed ? "expand" : "collapse"} /><span className="tab-text">Collapse</span>
    </button>
  );
}
