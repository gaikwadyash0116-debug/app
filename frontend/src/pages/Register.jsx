import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card } from "../components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";
import { toast } from "sonner";
import { formatApiError } from "../lib/api";
import { Sparkles } from "lucide-react";

export default function Register() {
  const nav = useNavigate();
  const { register } = useAuth();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get("role") === "company" ? "company" : "student");
  const [form, setForm] = useState({
    name: "", email: "", password: "",
    education: "", graduation_year: 2024, skills: "",
    company_name: "", industry: ""
  });
  const [loading, setLoading] = useState(false);

  const update = (k, v) => setForm({ ...form, [k]: v });

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        name: form.name, email: form.email, password: form.password, role,
        ...(role === "student" ? {
          education: form.education,
          graduation_year: Number(form.graduation_year),
          skills: form.skills.split(",").map(s=>s.trim()).filter(Boolean)
        } : {
          company_name: form.company_name,
          industry: form.industry,
        }),
      };
      const user = await register(payload);
      toast.success("Account created!");
      nav(role === "company" ? "/company" : "/student");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-emerald-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-8 shadow-xl">
        <Link to="/" className="flex items-center gap-2 mb-6">
          <div className="h-8 w-8 rounded-lg gradient-blue flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <span className="font-bold text-lg">RecruitAI</span>
        </Link>
        <h1 className="text-2xl font-bold mb-1">Create your account</h1>
        <p className="text-sm text-slate-500 mb-6">Join to find opportunities or post jobs</p>

        <Tabs value={role} onValueChange={setRole} className="mb-6">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="student" data-testid="role-tab-student">Student</TabsTrigger>
            <TabsTrigger value="company" data-testid="role-tab-company">Company</TabsTrigger>
          </TabsList>
        </Tabs>

        <form onSubmit={submit} className="space-y-3" data-testid="register-form">
          <div>
            <Label>Full name</Label>
            <Input required value={form.name} onChange={(e)=>update("name",e.target.value)} data-testid="reg-name" />
          </div>
          <div>
            <Label>Email</Label>
            <Input required type="email" value={form.email} onChange={(e)=>update("email",e.target.value)} data-testid="reg-email" />
          </div>
          <div>
            <Label>Password</Label>
            <Input required type="password" minLength={6} value={form.password} onChange={(e)=>update("password",e.target.value)} data-testid="reg-password" />
          </div>

          {role === "student" ? (
            <>
              <div>
                <Label>Education</Label>
                <Input placeholder="B.Tech CSE" value={form.education} onChange={(e)=>update("education",e.target.value)} data-testid="reg-education" />
              </div>
              <div>
                <Label>Skills (comma separated)</Label>
                <Input placeholder="Python, React, SQL" value={form.skills} onChange={(e)=>update("skills",e.target.value)} data-testid="reg-skills" />
              </div>
            </>
          ) : (
            <>
              <div>
                <Label>Company name</Label>
                <Input required value={form.company_name} onChange={(e)=>update("company_name",e.target.value)} data-testid="reg-company" />
              </div>
              <div>
                <Label>Industry</Label>
                <Input placeholder="Software" value={form.industry} onChange={(e)=>update("industry",e.target.value)} data-testid="reg-industry" />
              </div>
            </>
          )}

          <Button type="submit" disabled={loading} className={`w-full text-white ${role === "company" ? "gradient-blue" : "gradient-green"} hover:opacity-90`} data-testid="reg-submit">
            {loading ? "Creating..." : "Create account"}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-500">
          Already have an account? <Link to="/login" className="text-blue-600 hover:underline">Sign in</Link>
        </div>
      </Card>
    </div>
  );
}
