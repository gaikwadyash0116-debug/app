import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "./ui/button";
import { LogOut, Bell } from "lucide-react";

export function DashboardLayout({ nav, title, accent = "blue", children, topRight }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const accentMap = {
    blue: { bar: "gradient-blue", text: "text-blue-600", bg: "bg-blue-50", hover: "hover:bg-blue-50", active: "bg-blue-50 text-blue-700 border-l-4 border-blue-600" },
    green: { bar: "gradient-green", text: "text-emerald-600", bg: "bg-emerald-50", hover: "hover:bg-emerald-50", active: "bg-emerald-50 text-emerald-700 border-l-4 border-emerald-600" },
    navy: { bar: "gradient-navy", text: "text-indigo-900", bg: "bg-indigo-50", hover: "hover:bg-indigo-50", active: "bg-indigo-50 text-indigo-900 border-l-4 border-indigo-900" },
  };
  const a = accentMap[accent];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col" data-testid="dashboard-sidebar">
        <div className={`h-16 flex items-center px-6 ${a.bar} text-white font-bold text-lg`}>
          <span data-testid="portal-title">{title}</span>
        </div>
        <nav className="flex-1 py-4">
          {nav.map((item) => {
            const isActive = location.pathname === item.path || location.hash === `#${item.key}`;
            return (
              <Link
                key={item.key}
                to={item.path}
                data-testid={`nav-${item.key}`}
                className={`flex items-center gap-3 px-6 py-3 text-sm transition-colors ${isActive ? a.active : `text-slate-600 ${a.hover}`}`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-200 p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className={`h-9 w-9 rounded-full ${a.bg} ${a.text} flex items-center justify-center font-semibold text-sm`}>
              {(user?.name || "U").charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{user?.name}</div>
              <div className="text-xs text-slate-500 truncate">{user?.email}</div>
            </div>
          </div>
          <Button
            variant="outline" size="sm" className="w-full"
            onClick={() => { logout(); navigate("/"); }}
            data-testid="logout-btn"
          >
            <LogOut className="h-3.5 w-3.5 mr-2" /> Sign out
          </Button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8">
          <h1 className="text-xl font-semibold text-slate-800" data-testid="page-title">
            {nav.find(n => n.path === location.pathname)?.label || title}
          </h1>
          <div className="flex items-center gap-3">
            {topRight}
            <button className="relative p-2 rounded-lg hover:bg-slate-100" data-testid="notifications-bell">
              <Bell className="h-5 w-5 text-slate-600" />
            </button>
          </div>
        </header>
        <div className="flex-1 overflow-auto p-8">{children}</div>
      </main>
    </div>
  );
}
