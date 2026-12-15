"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gift, LayoutGrid, ListChecks, Settings, Share2, type LucideIcon } from "lucide-react";

// Hauptnavigation des Dashboards. Ermittelt den aktiven Tab selbst ueber
// usePathname(), statt einen active-Prop von jeder Seite zu verlangen.
//
// - Ab sm (Desktop/Tablet): Tabs mit Symbol im Header (nav-Slot von
//   SiteHeader); eine Markierung gleitet beim Wechsel zum aktiven Tab.
// - Darunter (Handy): schwebende, runde Leiste (wie bei iOS) mit Symbol + Text, gut
//   mit dem Daumen erreichbar; eine Pille gleitet zum aktiven Tab.
//   Das Dashboard-Layout haengt einen Platzhalter unter den Inhalt, damit
//   nichts verdeckt wird.
// Ein Tab mit href: null wird als nicht-klickbarer Platzhalter mit
// "bald"-Hinweis gezeigt (frueher fuer "Gesamtliste", seit A11/#5 eine
// eigene Route) - fuer kuenftige Bereiche, statt auf eine 404 zu verlinken.
//
// Es ist immer nur eine der beiden Navs sichtbar (die andere ist display:
// none und damit auch fuer Screenreader weg) - kein doppelter Landmark.
// Typ ausdruecklich angegeben (statt "as const"), damit der Platzhalter-
// Zweig gueltig bleibt, auch wenn gerade alle Tabs eine Adresse haben.
const TABS: { key: string; href: string | null; label: string; mobileLabel?: string; mobileAriaLabel?: string; Icon: LucideIcon }[] = [
  { key: "uebersicht", href: "/dashboard", label: "Übersicht", Icon: LayoutGrid },
  { key: "gesamtliste", href: "/dashboard/gesamtliste", label: "Gesamtliste", mobileLabel: "Liste", Icon: ListChecks },
  { key: "teilen", href: "/dashboard/teilen", label: "Geteilte Links", mobileLabel: "Links", Icon: Share2 },
  { key: "wichteln", href: "/dashboard/wichteln", label: "Wichteln", Icon: Gift },
];

// Einstellungen: auf Desktop kein Haupt-Tab (eigenes Icon im Header,
// siehe site-header.tsx), auf Mobile aber letzter Eintrag der unteren
// Tabbar - deshalb eigene Konstante statt in TABS.
const SETTINGS_TAB = { key: "einstellungen", href: "/dashboard/einstellungen", label: "Einstellungen", mobileLabel: "Optionen", mobileAriaLabel: "Optionen und Einstellungen", Icon: Settings };
const MOBILE_TABS = [...TABS, SETTINGS_TAB];

function activeKey(pathname: string) {
  let best: { key: string; href: string } | null = null;
  for (const { key, href } of MOBILE_TABS) {
    if (!href) continue;
    // Übersicht bleibt nur auf der Startseite des Dashboards aktiv.
    const matches = pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
    if (matches && (!best || href.length > best.href.length)) best = { key, href };
  }
  return best?.key ?? null;
}

export function DashboardNav() {
  const pathname = usePathname();
  const active = activeKey(pathname);
  // Fuer die mobile Tabbar (inkl. Einstellungen) - der Desktop-
  // nav-glider ermittelt seine Position stattdessen direkt per DOM
  // (aria-current), siehe place() unten.
  const activeIndex = MOBILE_TABS.findIndex((tab) => tab.key === active);

  const navRef = useRef<HTMLElement>(null);
  const gliderRef = useRef<HTMLSpanElement>(null);
  const placedOnce = useRef(false);

  // Header-Markierung unter den aktiven Tab legen (direkt am DOM, kein
  // State): erste Platzierung ohne Animation, danach gleitet sie.
  useEffect(() => {
    function place() {
      const nav = navRef.current;
      const glider = gliderRef.current;
      if (!nav || !glider) return;
      const current = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!current || current.offsetWidth === 0) {
        glider.style.opacity = "0";
        return;
      }
      glider.style.width = `${current.offsetWidth}px`;
      glider.style.transform = `translateX(${current.offsetLeft}px)`;
      glider.style.opacity = "1";
      if (!placedOnce.current) {
        placedOnce.current = true;
        requestAnimationFrame(() => {
          glider.style.transition =
            "transform 280ms cubic-bezier(0.2, 0, 0, 1), width 280ms cubic-bezier(0.2, 0, 0, 1), opacity 150ms";
        });
      }
    }
    place();
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("resize", place);
    };
  }, [pathname]);

  return (
    <>
      <nav
        ref={navRef}
        aria-label="Hauptnavigation"
        className="relative hidden gap-1 sm:flex print:hidden"
      >
        <span ref={gliderRef} aria-hidden="true" className="nav-glider" />
        {TABS.map(({ key, href, label, Icon }) =>
          href ? (
            <Link
              key={key}
              href={href}
              aria-current={active === key ? "page" : undefined}
              className={`relative z-10 flex items-center gap-2 rounded-full px-4 py-2 text-sm whitespace-nowrap text-on-header transition duration-150 ${
                active === key ? "font-semibold" : "hover:bg-on-header-hover"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </Link>
          ) : (
            <span
              key={key}
              aria-disabled="true"
              className="relative z-10 flex cursor-not-allowed items-center gap-2 rounded-full px-4 py-2 text-sm whitespace-nowrap text-on-header/70"
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
              <span className="rounded-full border border-on-header/40 px-1.5 text-[10px] leading-4">
                bald
              </span>
            </span>
          ),
        )}
      </nav>

      <nav
        aria-label="Hauptnavigation"
        className="tabbar surface fixed inset-x-4 z-40 rounded-full p-1.5 shadow-pop sm:hidden print:hidden"
      >
        {/* Die Spaltenzahl kommt aus MOBILE_TABS.length (--tab-count): Grid
            hier und .tabbar-glider (globals.css) lesen dieselbe Variable,
            ein neuer Eintrag in TABS passt sich also von selbst an (#290). */}
        <div
          className="relative grid"
          style={
            {
              "--tab-count": MOBILE_TABS.length,
              gridTemplateColumns: "repeat(var(--tab-count), minmax(0, 1fr))",
            } as React.CSSProperties
          }
        >
          {activeIndex >= 0 && (
            <span
              aria-hidden="true"
              className="tabbar-glider"
              style={{ "--tab-index": activeIndex } as React.CSSProperties}
            />
          )}
          {MOBILE_TABS.map(({ key, href, label, mobileLabel, mobileAriaLabel, Icon }) =>
            href ? (
              <Link
                key={key}
                href={href}
                aria-label={mobileAriaLabel ?? label}
                aria-current={active === key ? "page" : undefined}
                className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-0.5 py-1 text-center text-xs leading-tight transition-colors duration-150 active:scale-95 ${
                  active === key ? "font-semibold text-accent" : "text-muted"
                }`}
              >
                <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
                <span className="w-full wrap-anywhere">{mobileLabel ?? label}</span>
              </Link>
            ) : (
              <span
                key={key}
                aria-disabled="true"
                className="relative flex min-h-14 min-w-0 cursor-not-allowed flex-col items-center justify-center gap-0.5 rounded-full px-0.5 py-1 text-center text-xs leading-tight text-muted opacity-60"
              >
                <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
                <span className="w-full wrap-anywhere">{mobileLabel ?? label} · bald</span>
              </span>
            ),
          )}
        </div>
      </nav>
    </>
  );
}
