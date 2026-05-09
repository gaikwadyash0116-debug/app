import React, { useEffect, useState } from "react";
import { Routes, Route, Link } from "react-router-dom";
import { DashboardLayout } from "../components/DashboardLayout";
import { LayoutDashboard, User, FileText, Briefcase, Bell, Target } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Progress } from "../components/ui/progress";
import { SkillList } from "../components/SkillPills";
import { toast } from "sonner";

const NAV = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/student" },
  { key: "profile", label: "Profile", icon: User, path: "/student/profile" },
  { key: "applications", label: "My Applications", icon: FileText, path: "/student/applications" },
  { key: "matches", label: "Job Matches", icon: Briefcase, path: "/student/matches" },
  { key: "skill-gap", label: "Skill Gap", icon: Target, path: "/student/skill-gap" },
  { key: "notifications", label: "Notifications", icon: Bell, path: "/student/notifications" },
];

export default function StudentPortal() {
  return (
    <DashboardLayout nav={NAV} title="Student Portal" accent="green">
      <Routes>
        <Route index element={<StudentHome />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="applications" element={<ApplicationsPage />} />
        <Route path="matches" element={<MatchesPage />} />
        <Route path="skill-gap" element={<SkillGapPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Routes>
    </DashboardLayout>
  );
}

/* ================= HOME ================= */

function StudentHome() {
  const { user } = useAuth();
  const [matches, setMatches] = useState([]);
  const [gap, setGap] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const m = await api.get("/students/me/matches");
        const g = await api.get("/students/me/skill-gap");

        setMatches(m.data || []);
        setGap(g.data || null);

        console.log("MATCHES:", m.data);
        console.log("GAP:", g.data);
      } catch (err) {
        console.log("HOME ERROR:", err);
        toast.error("Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const profileCompletion = user?.skills?.length
    ? Math.min(60 + user.skills.length * 5, 95)
    : 50;

  if (loading) return <div className="p-6">Loading dashboard...</div>;

  return (
    <div className="space-y-6">
      <Card className="p-6 bg-emerald-600 text-white">
        <div className="flex justify-between">
          <div>
            <h2 className="text-xl font-bold">{user?.name}</h2>
            <p>{user?.email}</p>
          </div>
          <div className="text-right">
            <div>{profileCompletion}%</div>
          </div>
        </div>
        <Progress value={profileCompletion} />
      </Card>

      <Card className="p-6">
        <h3 className="font-semibold mb-3">Top Matches</h3>

        {matches.length === 0 ? (
          <p>No matches yet</p>
        ) : (
          matches.map((m, i) => (
            <div key={i} className="border p-3 mb-2 rounded">
              <h4>{m?.job?.title || "No Title"}</h4>
              <p>{m?.job?.company_name || "Unknown"}</p>
              <b>{Math.round(m?.match_score || 0)}%</b>
            </div>
          ))
        )}
      </Card>

      {gap && (
        <Card className="p-6">
          <h3>Skill Gap</h3>
          <SkillList skills={gap?.missing_skills || []} />
        </Card>
      )}
    </div>
  );
}

/* ================= OTHER PAGES (SAFE BASIC) ================= */

function ProfilePage() {
  const { user } = useAuth();
  return (
    <Card className="p-6">
      <h3>{user?.name}</h3>
      <p>{user?.email}</p>
    </Card>
  );
}

function ApplicationsPage() {
  const [apps, setApps] = useState([]);

  useEffect(() => {
    api.get("/applications/me")
      .then((r) => setApps(r.data || []))
      .catch((err) => console.log("APP ERROR:", err));
  }, []);

  return (
    <Card className="p-6">
      <h3>Applications</h3>
      {apps.map((a, i) => (
        <div key={i}>
          {a?.job?.title}
        </div>
      ))}
    </Card>
  );
}

function MatchesPage() {
  const [matches, setMatches] = useState([]);

  useEffect(() => {
    api.get("/students/me/matches")
      .then((r) => setMatches(r.data || []))
      .catch((err) => console.log(err));
  }, []);

  return (
    <Card className="p-6">
      <h3>Matches</h3>
      {matches.map((m, i) => (
        <div key={i}>
          {m?.job?.title}
        </div>
      ))}
    </Card>
  );
}

function SkillGapPage() {
  const [gap, setGap] = useState(null);

  useEffect(() => {
    api.get("/students/me/skill-gap")
      .then((r) => setGap(r.data))
      .catch((err) => console.log(err));
  }, []);

  if (!gap) return <div>Loading...</div>;

  return (
    <Card className="p-6">
      <SkillList skills={gap?.missing_skills || []} />
    </Card>
  );
}

function NotificationsPage() {
  const [notes, setNotes] = useState([]);

  useEffect(() => {
    api.get("/notifications/me")
      .then((r) => setNotes(r.data || []))
      .catch((err) => console.log(err));
  }, []);

  return (
    <Card className="p-6">
      {notes.length === 0 ? (
        <p>No notifications</p>
      ) : (
        notes.map((n, i) => <div key={i}>{n?.message}</div>)
      )}
    </Card>
  );
}