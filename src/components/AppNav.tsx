"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Send,
  LayoutDashboard,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Database,
  BarChart3,
  Megaphone,
  History,
  ClipboardCheck,
  Menu,
  X,
} from "lucide-react";

export type SidebarTabId = "dashboard" | "telegram_bot";

interface SidebarItem {
  id: SidebarTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const SIDEBAR_ITEMS: SidebarItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    id: "telegram_bot",
    label: "Telegram Bot",
    icon: Send,
  },
];

interface AppNavProps {
  activeSection: SidebarTabId;
  onSelectSection: (section: SidebarTabId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onLogout: () => void;
  feedCount?: number;
  role?: "admin" | "viewer";
}

export function AppNav({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  onLogout,
  feedCount = 0,
  role = "admin",
}: AppNavProps) {
  const pathname = usePathname();
  const [mounted, setMounted] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);
  const effectiveRole = mounted ? role : "admin";
  const isStartupsPage = pathname?.startsWith("/admin/startups");
  const isProductMetricsPage = pathname?.startsWith("/admin/product-metrics");
  const isMarketingPage = pathname?.startsWith("/admin/marketing");
  const isLogsPage = pathname?.startsWith("/admin/logs");
  const isTechAuditPage = pathname?.startsWith("/admin/tech-audit");
  const isSubPage = isStartupsPage || isProductMetricsPage || isMarketingPage || isLogsPage || isTechAuditPage;

  return (
    <>
      {/* Мобильная верхняя панель */}
      <div className="md:hidden sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4">
        <span className="font-extrabold text-sm tracking-tight text-slate-900">
          DISRUPT x SBER500
        </span>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Открыть меню"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Мобильный выдвижной сайдбар */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex h-full w-64 flex-col justify-between bg-white shadow-xl">
            <div className="overflow-y-auto">
              <div className="flex h-14 items-center justify-between border-b border-slate-100 px-4">
                <span className="font-extrabold text-sm tracking-tight text-slate-900">
                  DISRUPT x SBER500
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="p-3 space-y-1">
                {SIDEBAR_ITEMS.filter((item) => effectiveRole === "admin" || item.id === "dashboard").map((item) => {
                  const Icon = item.icon;
                  const isActive = !isSubPage && activeSection === item.id;
                  return (
                    <div key={item.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSection(item.id);
                          setMobileOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13px] ${
                          isActive
                            ? "bg-indigo-50 text-indigo-700 font-semibold"
                            : "font-medium text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-3 truncate">
                          <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-indigo-600" : "text-slate-400"}`} />
                          <span className="truncate">{item.label}</span>
                        </div>
                      </button>
                      {item.id === "dashboard" && (
                        <div className="pl-6 space-y-0.5">
                          {effectiveRole === "admin" && (
                            <Link href="/admin/startups" onClick={() => setMobileOpen(false)} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] ${isStartupsPage ? "bg-indigo-50 text-indigo-700 font-semibold" : "text-slate-600 hover:bg-slate-50"}`}>
                              <Database className="w-3.5 h-3.5 shrink-0" />
                              <span>Стартапы и API</span>
                            </Link>
                          )}
                          <Link href="/admin/product-metrics" onClick={() => setMobileOpen(false)} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] ${isProductMetricsPage ? "bg-indigo-50 text-indigo-700 font-semibold" : "text-slate-600 hover:bg-slate-50"}`}>
                            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                            <span>Продуктовые метрики</span>
                          </Link>
                          <Link href="/admin/marketing" onClick={() => setMobileOpen(false)} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] ${isMarketingPage ? "bg-indigo-50 text-indigo-700 font-semibold" : "text-slate-600 hover:bg-slate-50"}`}>
                            <Megaphone className="w-3.5 h-3.5 shrink-0" />
                            <span>Маркетинг</span>
                          </Link>
                          <Link href="/admin/tech-audit" onClick={() => setMobileOpen(false)} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] ${isTechAuditPage ? "bg-indigo-50 text-indigo-700 font-semibold" : "text-slate-600 hover:bg-slate-50"}`}>
                            <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>Тех аудит</span>
                          </Link>
                          {effectiveRole === "admin" && (
                            <Link href="/admin/logs" onClick={() => setMobileOpen(false)} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] ${isLogsPage ? "bg-indigo-50 text-indigo-700 font-semibold" : "text-slate-600 hover:bg-slate-50"}`}>
                              <History className="w-3.5 h-3.5 shrink-0" />
                              <span>Логи</span>
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            </div>
            <div className="p-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Выйти</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Десктопный сайдбар */}
      <aside
        className={`hidden md:flex bg-white border-r border-slate-200/80 flex-col justify-between shrink-0 transition-all duration-200 select-none h-screen sticky top-0 ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
      {/* Верхняя часть: DUSRUPT + Список вкладок */}
      <div>
        <div className={`h-16 border-b border-slate-100 flex items-center ${collapsed ? "justify-center px-2" : "px-5"}`}>
          {collapsed ? (
            <span className="font-extrabold text-sm tracking-tight text-slate-900">
              DxS
            </span>
          ) : (
            <span className="font-extrabold text-sm tracking-tight text-slate-900">
              DISRUPT x SBER500
            </span>
          )}
        </div>

        {/* Меню разделов: только Dashboard и Telegram Bot */}
        <nav className="p-3 space-y-1">
          {SIDEBAR_ITEMS.filter((item) => effectiveRole === "admin" || item.id === "dashboard").map((item) => {
            const Icon = item.icon;
            const isActive = !isSubPage && activeSection === item.id;

            return (
              <div key={item.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition-all cursor-pointer ${
                    isActive
                      ? "bg-indigo-50 text-indigo-700 font-semibold"
                      : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-3 truncate">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? "text-indigo-600" : "text-slate-400"
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </div>

                  {!collapsed && item.id === "telegram_bot" && feedCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold rounded-md ${
                        isActive
                          ? "bg-indigo-100 text-indigo-700"
                          : "bg-indigo-50 text-indigo-600"
                      }`}
                    >
                      {feedCount}
                    </span>
                  )}
                </button>

                {!collapsed && item.id === "dashboard" && (
                  <div className="pl-6 space-y-0.5">
                    {effectiveRole === "admin" && (
                      <Link
                        href="/admin/startups"
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] transition-colors ${
                          isStartupsPage
                            ? "bg-indigo-50 text-indigo-700 font-semibold"
                            : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        <Database
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isStartupsPage ? "text-indigo-600" : "text-slate-400"
                          }`}
                        />
                        <span className="truncate">Стартапы и API</span>
                      </Link>
                    )}
                    <Link
                      href="/admin/product-metrics"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] transition-colors ${
                        isProductMetricsPage
                          ? "bg-indigo-50 text-indigo-700 font-semibold"
                          : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <BarChart3
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isProductMetricsPage ? "text-indigo-600" : "text-slate-400"
                        }`}
                      />
                      <span className="truncate">Продуктовые метрики</span>
                    </Link>
                    <Link
                      href="/admin/marketing"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] transition-colors ${
                        isMarketingPage
                          ? "bg-indigo-50 text-indigo-700 font-semibold"
                          : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Megaphone
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isMarketingPage ? "text-indigo-600" : "text-slate-400"
                        }`}
                      />
                      <span className="truncate">Маркетинг</span>
                    </Link>
                    <Link
                      href="/admin/tech-audit"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] transition-colors ${
                        isTechAuditPage
                          ? "bg-indigo-50 text-indigo-700 font-semibold"
                          : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <ClipboardCheck
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isTechAuditPage ? "text-indigo-600" : "text-slate-400"
                        }`}
                      />
                      <span className="truncate">Тех аудит</span>
                    </Link>
                    {effectiveRole === "admin" && (
                      <Link
                        href="/admin/logs"
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] transition-colors ${
                          isLogsPage
                            ? "bg-indigo-50 text-indigo-700 font-semibold"
                            : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        <History
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isLogsPage ? "text-indigo-600" : "text-slate-400"
                          }`}
                        />
                        <span className="truncate">Логи</span>
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Нижняя часть: Выйти + Collapse Sidebar */}
      <div className="p-3 border-t border-slate-100 space-y-2">
        <button
          type="button"
          onClick={onLogout}
          title="Выйти"
          className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-[13px] font-medium text-rose-500 hover:bg-rose-50/70 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Выйти</span>}
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-100 text-slate-500 text-xs font-medium transition cursor-pointer"
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <>
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Collapse Sidebar</span>
            </>
          )}
        </button>
      </div>
    </aside>
    </>
  );
}
