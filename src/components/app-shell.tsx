"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ChartNoAxesCombined,
  Clock,
  House,
  Info,
  Leaf,
  MapPinned,
  Moon,
  Sun,
} from "lucide-react";
import { useSyncExternalStore } from "react";
import { AssistantFab } from "./assistant-fab";
import { LocationProvider } from "./location-context";
const nav = [
  ["/", "Dashboard", Activity],
  ["/clock", "Air Clock", Clock],
  ["/explore", "Explore AQI", MapPinned],
  ["/planner", "Daily Planner", ChartNoAxesCombined],
  ["/indoor", "Indoor Air", House],
  ["/impact", "My Impact", Leaf],
  ["/about", "About AERIS", Info],
] as const;
function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["class"] });
  return () => observer.disconnect();
}
const isLightTheme = () => document.documentElement.classList.contains("light");

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const light = useSyncExternalStore(subscribeTheme, isLightTheme, () => false);
  function toggle() {
    const next = !light;
    document.documentElement.classList.toggle("light", next);
    try {
      localStorage.setItem("aeris-theme", next ? "light" : "dark");
    } catch {}
  }
  return (
    <LocationProvider>
      <div className="aeris-shell">
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-mark">
              <Activity size={21} />
            </div>
            <div className="brand-text">
              <div className="font-bold tracking-wide">AERIS</div>
              <div className="text-xs muted">Urban Air Intelligence</div>
            </div>
          </div>
          <nav className="side-nav" aria-label="Primary">
            {nav.map(([href, label, Icon]) => (
              <Link
                key={href}
                href={href}
                className={`nav-item ${path === href ? "active" : ""}`}
                aria-label={label}
                aria-current={path === href ? "page" : undefined}
              >
                <Icon size={18} />
                <span className="nav-label">{label}</span>
              </Link>
            ))}
          </nav>
          <div className="sidebar-note">
            <span className="status-dot" />
            Live data first
            <br />
            <span>Modelled estimates are labelled</span>
          </div>
        </aside>
        <main className="main" id="main-content" tabIndex={-1}>
          <header className="topbar">
            <div className="page-title">
              {nav.find((x) => x[0] === path)?.[1] ?? "AERIS"}
            </div>
            <div className="top-actions">
              <span className="hidden sm:inline text-xs muted">
                No demo AQI
              </span>
              <button
                className="btn"
                aria-label="Toggle theme"
                onClick={toggle}
              >
                {light ? <Moon size={17} /> : <Sun size={17} />}
                <span className="hidden sm:inline">
                  {light ? "Dark" : "Light"}
                </span>
              </button>
            </div>
          </header>
          {children}
          <nav className="mobile-nav" aria-label="Mobile navigation">
            {nav
              .filter(([href]) => href !== "/about")
              .map(([href, label, Icon]) => (
                <Link
                  key={href}
                  href={href}
                  style={{ minWidth: 0, padding: "8px 3px", flex: 1 }}
                  className={path === href ? "active" : ""}
                  aria-current={path === href ? "page" : undefined}
                >
                  <Icon size={19} />
                  <span>
                    {label.replace("Daily ", "").replace(" AQI", "").replace("My ", "")}
                  </span>
                </Link>
              ))}
          </nav>
          <AssistantFab />
        </main>
      </div>
    </LocationProvider>
  );
}
