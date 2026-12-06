"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import "./admin.css";
import "./admin-shell.css";

const adminLinks = [
  { href: "/admin", label: "Dashboard", group: "Overview", icon: "grid" },
  { href: "/admin/orders", label: "Orders", group: "Platform", icon: "orders" },
  { href: "/admin/outlets", label: "Businesses & outlets", group: "Platform", icon: "store" },
  { href: "/admin/delivery-staff", label: "Delivery team", group: "Platform", icon: "people" },
  { href: "/admin/settlements", label: "Settlements", group: "Finance", icon: "wallet" },
  { href: "/admin/commissions", label: "Commission ledger", group: "Finance", icon: "chart" },
  { href: "/admin/workspace", label: "Operations workspace", group: "Operations", icon: "settings" },
];

function AdminIcon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    orders: <><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 12h7M8 16h7"/></>,
    store: <><path d="M3 10h18l-1.3-6H4.3L3 10Z"/><path d="M5 10v10h14V10M9 20v-6h6v6M3 10a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0"/></>,
    people: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1H3ZM16 5.5a3 3 0 0 1 0 5.8M18 14a4 4 0 0 1 3 4v2h-3"/></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2.5"/><path d="M3 9h18M16 14h2M6 5V4a2 2 0 0 1 2-2h10"/></>,
    chart: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 6-7"/><path d="M16 6h4v4"/></>,
    settings: <><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="m19.4 15 .1.1 1.2 1-1.4 2.4-1.5-.5a8 8 0 0 1-1.7 1l-.3 1.6h-2.8l-.3-1.6a8 8 0 0 1-1.7-1l-1.5.5-1.4-2.4 1.2-1a8 8 0 0 1 0-2l-1.2-1 1.4-2.4 1.5.5a8 8 0 0 1 1.7-1l.3-1.6h2.8l.3 1.6a8 8 0 0 1 1.7 1l1.5-.5 1.4 2.4-1.2 1a8 8 0 0 1 0 2Z" transform="translate(-1 -1) scale(1.08)"/></>,
  };

  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="admin-shell-icon">{paths[name] || paths.grid}</svg>;
}

export default function AdminShell({ children, role, name }: { children: ReactNode; role: string; name: string }) {
  const pathname = usePathname() || "/admin";
  const links = role === "EMPLOYEE" ? adminLinks.filter((item) => item.href === "/admin/workspace") : adminLinks;
  const groups = [...new Set(links.map((item) => item.group))];
  const currentPage = links.find((item) => item.href === "/admin" ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`))?.label || "Administration";

  return (
    <div className="admin-shell">
      <aside className="admin-shell-sidebar">
        <Link className="admin-shell-brand" href={role === "EMPLOYEE" ? "/admin/workspace" : "/admin"}>
          <span className="admin-shell-brand-mark" aria-hidden="true">Q</span>
          <span className="admin-shell-brand-copy"><strong>Qtoo</strong><small>{role === "EMPLOYEE" ? "Team workspace" : "Super Admin"}</small></span>
        </Link>
        <nav aria-label="Super Admin navigation" className="admin-shell-nav">
          {groups.map((group) => (
            <div className="admin-shell-nav-group" key={group}>
              <p className="admin-shell-nav-heading">{group}</p>
              {links.filter((item) => item.group === group).map((item) => {
                const active = item.href === "/admin" ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`admin-shell-nav-link${active ? " is-active" : ""}`}><AdminIcon name={item.icon}/><span>{item.label}</span>{active && <span className="admin-shell-active-dot"/>}</Link>;
              })}
            </div>
          ))}
        </nav>
        <div className="admin-shell-sidebar-note"><span className="admin-shell-online-dot"/>Platform tools are ready</div>
      </aside>

      <div className="admin-shell-main">
        <header className="admin-shell-topbar">
          <div><p className="admin-shell-eyebrow">QTOO PLATFORM</p><p className="admin-shell-topbar-title">{currentPage}</p></div>
          <div className="admin-shell-account"><span className="admin-shell-avatar">{name.trim().charAt(0).toUpperCase() || "Q"}</span><span><strong>{name || "Admin"}</strong><small>{role === "EMPLOYEE" ? "Team member" : "Super Admin"}</small></span></div>
        </header>
        <div className="admin-shell-content">{children}</div>
      </div>
    </div>
  );
}
