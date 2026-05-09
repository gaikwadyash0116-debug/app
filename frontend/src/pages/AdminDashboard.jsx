import React, { useEffect, useState } from "react";
import { Routes, Route } from "react-router-dom";
import { DashboardLayout } from "../components/DashboardLayout";
import { LayoutDashboard, Users, Building2, Briefcase, TrendingUp } from "lucide-react";
import { api } from "../lib/api";
import { Card } from "../components/ui/card";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";

const NAV = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/admin" },
  { key: "users", label: "Users", icon: Users, path: "/admin/users" },
  { key: "companies", label: "Companies", icon: Building2, path: "/admin/companies" },
];

export default function AdminDashboard() {
  return (
    <DashboardLayout nav={NAV} title="Admin Panel" accent="navy">
      <Routes>
        <Route index element={<AdminHome />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="companies" element={<CompaniesPage />} />
      </Routes>
    </DashboardLayout>
  );
}

function AdminHome() {
  const [stats, setStats] = useState(null);
  const [overview, setOverview] = useState([]);
  const [companies, setCompanies] = useState([]);
  useEffect(() => {
    api.get("/admin/stats").then((r)=>setStats(r.data));
    api.get("/admin/applications-overview").then((r)=>setOverview(r.data));
    api.get("/admin/companies").then((r)=>setCompanies(r.data.slice(0,5)));
  }, []);

  return (
    <div className="space-y-6 animate-fade-up" data-testid="admin-dashboard">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} color="blue" label="Total Users" value={stats?.total_users} />
        <StatCard icon={Building2} color="indigo" label="Total Companies" value={stats?.total_companies} />
        <StatCard icon={Briefcase} color="orange" label="Total Jobs" value={stats?.total_jobs} />
        <StatCard icon={TrendingUp} color="emerald" label="Successful Hires" value={stats?.successful_hires} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-6 lg:col-span-2">
          <h3 className="font-semibold mb-4">Applications Overview</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={overview}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-6">
          <h3 className="font-semibold mb-4">Recent Companies</h3>
          <div className="space-y-3">
            {companies.map((c) => (
              <div key={c.id} className="flex items-center gap-3" data-testid={`recent-company-${c.id}`}>
                <div className="h-9 w-9 rounded-lg bg-blue-50 flex items-center justify-center">
                  <Building2 className="h-4 w-4 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{c.company_name || c.name}</div>
                  <div className="text-xs text-slate-500">posted {c.jobs_count} jobs</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, color, label, value }) {
  const cls = {
    blue: "bg-blue-50 text-blue-600",
    indigo: "bg-indigo-50 text-indigo-600",
    orange: "bg-orange-50 text-orange-600",
    emerald: "bg-emerald-50 text-emerald-600",
  }[color];
  return (
    <Card className="p-5" data-testid={`stat-${label.toLowerCase().replace(/\s+/g,'-')}`}>
      <div className={`h-10 w-10 rounded-lg ${cls} flex items-center justify-center mb-3`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="text-3xl font-bold text-slate-900">{value ?? "—"}</div>
      <div className="text-sm text-slate-500 mt-1">{label}</div>
    </Card>
  );
}

function UsersPage() {
  const [users, setUsers] = useState([]);
  useEffect(() => { api.get("/admin/users").then((r)=>setUsers(r.data)); }, []);
  return (
    <Card className="p-6 animate-fade-up">
      <h3 className="font-semibold mb-4">All Users</h3>
      <Table>
        <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead></TableRow></TableHeader>
        <TableBody>
          {users.map((u) => (
            <TableRow key={u.id}>
              <TableCell className="font-medium">{u.name}</TableCell>
              <TableCell>{u.email}</TableCell>
              <TableCell><span className="px-2 py-0.5 rounded text-xs bg-slate-100">{u.role}</span></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

function CompaniesPage() {
  const [comps, setComps] = useState([]);
  useEffect(() => { api.get("/admin/companies").then((r)=>setComps(r.data)); }, []);
  return (
    <Card className="p-6 animate-fade-up">
      <h3 className="font-semibold mb-4">Companies</h3>
      <Table>
        <TableHeader><TableRow><TableHead>Company</TableHead><TableHead>Industry</TableHead><TableHead>Jobs</TableHead></TableRow></TableHeader>
        <TableBody>
          {comps.map((c) => (
            <TableRow key={c.id}>
              <TableCell className="font-medium">{c.company_name || c.name}</TableCell>
              <TableCell>{c.industry || "—"}</TableCell>
              <TableCell>{c.jobs_count}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
