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
  ["/", "Today", Activity],
  ["/clock", "Air Clock", Clock],
  ["/planner", "Planner", ChartNoAxesCombined],
  ["/indoor", "Indoor", House],
  ["/explore", "Explore", MapPinned],
  ["/impact", "My Impact", Leaf],
  ["/about", "About", Info],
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
        <header className="topnav">
          <Link href="/" className="brand" aria-label="AERIS home">
            <span className="brand-mark">
              <Activity size={20} aria-hidden="true" />
            </span>
            <span className="brand-text">
              <span className="brand-name">AERIS</span>
              <span className="brand-sub">Urban air intelligence</span>
            </span>
          </Link>
          <nav className="top-links" aria-label="Primary">
            {nav.map(([href, label, Icon]) => (
              <Link
                key={href}
                href={href}
                className={`top-link ${path === href ? "active" : ""}`}
                aria-current={path === href ? "page" : undefined}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </Link>
            ))}
          </nav>
          <button
            className="btn theme-btn"
            aria-label={light ? "Switch to dark theme" : "Switch to light theme"}
            onClick={toggle}
          >
            {light ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        </header>
        <main className="main" id="main-content" tabIndex={-1}>
          {children}
          <nav className="mobile-nav" aria-label="Mobile navigation">
            {nav
              .filter(([href]) => href !== "/about" && href !== "/explore")
              .map(([href, label, Icon]) => (
                <Link
                  key={href}
                  href={href}
                  style={{ minWidth: 0, padding: "8px 3px", flex: 1 }}
                  className={path === href ? "active" : ""}
                  aria-current={path === href ? "page" : undefined}
                >
                  <Icon size={19} aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              ))}
          </nav>
          <AssistantFab />
        </main>
      </div>
    </LocationProvider>
  );
}
