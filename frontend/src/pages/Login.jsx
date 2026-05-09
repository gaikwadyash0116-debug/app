import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card } from "../components/ui/card";
import { toast } from "sonner";
import { formatApiError } from "../lib/api";
import { Sparkles } from "lucide-react";

export default function Login() {
  const nav = useNavigate();
  const { login } = useAuth();
  const loc = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name}!`);
      if (user.role === "admin") nav("/admin");
      else if (user.role === "company") nav("/company");
      else nav("/student");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (e, p) => { setEmail(e); setPassword(p); };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-emerald-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-8 shadow-xl border-slate-200">
        <Link to="/" className="flex items-center gap-2 mb-6" data-testid="back-home">
          <div className="h-8 w-8 rounded-lg gradient-blue flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <span className="font-bold text-lg">RecruitAI</span>
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Welcome back</h1>
        <p className="text-sm text-slate-500 mb-6">Sign in to your RecruitAI account</p>

        <form onSubmit={submit} className="space-y-4" data-testid="login-form">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e)=>setEmail(e.target.value)} required data-testid="login-email" placeholder="you@example.com" />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={password} onChange={(e)=>setPassword(e.target.value)} required data-testid="login-password" placeholder="••••••••" />
          </div>
          <Button type="submit" disabled={loading} className="w-full gradient-blue text-white hover:opacity-90" data-testid="login-submit">
            {loading ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-500">
          No account?{" "}
          <Link to="/register" className="text-blue-600 hover:underline font-medium" data-testid="go-register">Sign up</Link>
        </div>

        <div className="mt-6 pt-6 border-t border-slate-200">
          <p className="text-xs text-slate-500 mb-3 text-center font-medium">Demo accounts — click to fill</p>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <button type="button" onClick={()=>quickFill("aman@demo.com","Student@123")} className="p-2 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100" data-testid="demo-student">Student</button>
            <button type="button" onClick={()=>quickFill("hr@techsolutions.com","Company@123")} className="p-2 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100" data-testid="demo-company">Company</button>
            <button type="button" onClick={()=>quickFill("admin@recruit.ai","Admin@123")} className="p-2 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100" data-testid="demo-admin">Admin</button>
          </div>
        </div>
      </Card>
    </div>
  );
}
