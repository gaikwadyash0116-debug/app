import React, { useEffect, useState } from "react";
import { Routes, Route, Link } from "react-router-dom";
import { DashboardLayout } from "../components/DashboardLayout";
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  Users,
  CheckCircle2,
  Building2,
  Plus,
  Download,
  Search,
} from "lucide-react";
import { api, formatApiError } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Textarea } from "../components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { SkillList } from "../components/SkillPills";
import { MatchScoreRing } from "../components/MatchScoreRing";
import { toast } from "sonner";

/* ---------------- NAV ---------------- */
const NAV = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/company" },
  { key: "jobs", label: "Jobs", icon: Briefcase, path: "/company/jobs" },
  { key: "applications", label: "Applications", icon: FileText, path: "/company/applications" },
  { key: "shortlisted", label: "Shortlisted", icon: Users, path: "/company/shortlisted" },
  { key: "selected", label: "Selected", icon: CheckCircle2, path: "/company/selected" },
  { key: "profile", label: "Company Profile", icon: Building2, path: "/company/profile" },
];

/* ---------------- MAIN ---------------- */
export default function CompanyPortal() {
  return (
    <DashboardLayout nav={NAV} title="Company Portal" accent="blue">
      <Routes>
        <Route index element={<CompanyHome />} />
        <Route path="jobs" element={<JobsPage />} />
        <Route path="applications" element={<ApplicationsPage />} />
        <Route path="shortlisted" element={<ShortlistedPage />} />
        <Route path="selected" element={<SelectedPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="screen/:jobId" element={<ScreenEngine />} />
      </Routes>
    </DashboardLayout>
  );
}

/* ---------------- HOME ---------------- */
function CompanyHome() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [shortlists, setShortlists] = useState([]);

  useEffect(() => {
    api.get(`/jobs?company_id=${user.id}`).then((r) => setJobs(r.data || []));
    api.get(`/shortlists/company/${user.id}`)
      .then((r) => setShortlists(r.data || []))
      .catch(console.log);
  }, [user]);

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h3 className="font-semibold mb-4">Job Postings</h3>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Applicants</TableHead>
              <TableHead>Shortlisted</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>

          <TableBody>
            {jobs.map((j) => (
              <TableRow key={j.id}>
                <TableCell>{j.title}</TableCell>
                <TableCell>{j.applicants_count}</TableCell>
                <TableCell>{j.shortlisted_count}</TableCell>
                <TableCell>
                  <Badge>{j.status}</Badge>
                </TableCell>
                <TableCell>
                  <Link to={`/company/screen/${j.id}`}>
                    <Button size="sm" variant="outline">
                      <Search className="h-4 w-4 mr-1" />
                      AI Screen
                    </Button>
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

/* ---------------- JOBS PAGE (FIXED DIALOG) ---------------- */
function JobsPage() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [open, setOpen] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    requirements: "",
    experience_required: 0,
    location: "Remote",
    salary_range: "",
  });

  const load = () =>
    api.get(`/jobs?company_id=${user.id}`).then((r) => setJobs(r.data || []));

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    try {
      await api.post("/jobs", {
        title: form.title,
        description: form.description,
        requirements: form.requirements
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        experience_required: Number(form.experience_required),
        location: form.location,
        salary_range: form.salary_range,
      });

      toast.success("Job posted");
      setOpen(false);
      load();

      setForm({
        title: "",
        description: "",
        requirements: "",
        experience_required: 0,
        location: "Remote",
        salary_range: "",
      });
    } catch (e) {
      toast.error(formatApiError(e));
    }
  };

  return (
    <div>
      <div className="flex justify-between mb-4">
        <h2 className="text-xl font-semibold">Jobs</h2>

        {/* FIXED BUTTON (no DialogTrigger) */}
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Post Job
        </Button>
      </div>

      {/* Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Job</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label>Title</Label>
              <Input
                value={form.title}
                onChange={(e) =>
                  setForm({ ...form, title: e.target.value })
                }
              />
            </div>

            <div>
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </div>

            <div>
              <Label>Skills</Label>
              <Input
                value={form.requirements}
                onChange={(e) =>
                  setForm({ ...form, requirements: e.target.value })
                }
                placeholder="react, node, sql"
              />
            </div>

            <Button onClick={create} className="w-full">
              Publish
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Jobs list */}
      <div className="mt-4 space-y-3">
        {jobs.map((j) => (
          <Card key={j.id} className="p-4">
            <h3 className="font-semibold">{j.title}</h3>
            <p className="text-sm text-gray-500">{j.location}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ---------------- OTHER PAGES (simple safe) ---------------- */
function ApplicationsPage() {
  return <Card className="p-6">Applications</Card>;
}
function ShortlistedPage() {
  return <Card className="p-6">Shortlisted</Card>;
}
function SelectedPage() {
  return <Card className="p-6">Selected</Card>;
}
function ProfilePage() {
  return <Card className="p-6">Profile</Card>;
}
function ScreenEngine() {
  return <Card className="p-6">AI Screen</Card>;
}