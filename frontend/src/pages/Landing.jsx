import React from "react";
import { Link } from "react-router-dom";
import { Building2, GraduationCap, ShieldCheck, Brain, FileText, Target, BellRing, TrendingUp, Sparkles, ArrowRight } from "lucide-react";
import { Button } from "../components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      {/* Top bar */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2" data-testid="logo-link">
            <div className="h-8 w-8 rounded-lg gradient-blue flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-lg text-slate-900">RecruitAI</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/login"><Button variant="ghost" data-testid="nav-login">Sign in</Button></Link>
            <Link to="/register"><Button className="gradient-blue text-white hover:opacity-90" data-testid="nav-register">Get started</Button></Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-6 py-20 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 text-blue-700 text-xs font-medium mb-6 animate-fade-up">
          <Sparkles className="h-3.5 w-3.5" /> AI-Powered Resume Screening
        </div>
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 mb-4 animate-fade-up" data-testid="hero-title">
          AI Recruitment &<br/>
          <span className="bg-gradient-to-r from-blue-600 to-emerald-600 bg-clip-text text-transparent">Career Platform</span>
        </h1>
        <p className="text-base md:text-lg text-slate-600 max-w-2xl mx-auto mb-10 animate-fade-up">
          Smart Hiring. Better Careers. Match candidates with opportunities using AI-driven resume screening and skill gap analysis.
        </p>

        {/* Role cards */}
        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto mb-16">
          <RoleCard to="/register?role=company" icon={Building2} title="Companies" subtitle="Post Jobs" color="blue" testid="role-company" />
          <RoleCard to="/register?role=student" icon={GraduationCap} title="Students" subtitle="Find Jobs" color="green" testid="role-student" />
          <RoleCard to="/login?role=admin" icon={ShieldCheck} title="Admin" subtitle="Manage System" color="purple" testid="role-admin" />
        </div>
      </section>

      {/* Key Features */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <h2 className="text-lg md:text-lg font-semibold text-center text-slate-800 mb-10">Key Features</h2>
        <div className="grid md:grid-cols-3 gap-5">
          <Feature icon={FileText} title="AI Resume Screening" desc="Match Score & Ranking" color="blue" />
          <Feature icon={GraduationCap} title="Job Matching" desc="Find relevant jobs" color="green" />
          <Feature icon={TrendingUp} title="Skill Gap Analysis" desc="Improve your skills" color="orange" />
          <Feature icon={Target} title="Career Guidance" desc="Get career advice" color="blue" />
          <Feature icon={FileText} title="Resume Builder" desc="Create & Download" color="purple" />
          <Feature icon={BellRing} title="Real-time Notifications" desc="Stay updated" color="green" />
        </div>
      </section>

      {/* System Architecture */}
      <section className="max-w-7xl mx-auto px-6 py-16 bg-slate-50 rounded-3xl my-10">
        <h2 className="text-lg md:text-lg font-semibold text-center text-slate-800 mb-10">System Architecture</h2>
        <div className="flex flex-wrap items-center justify-center gap-4">
          {[
            { label: "Frontend", sub: "React", color: "bg-blue-100 text-blue-700" },
            { label: "Backend", sub: "FastAPI", color: "bg-emerald-100 text-emerald-700" },
            { label: "AI Engine", sub: "Python NLP/ML", color: "bg-purple-100 text-purple-700" },
            { label: "Database", sub: "MongoDB", color: "bg-orange-100 text-orange-700" },
            { label: "Storage", sub: "Cloud", color: "bg-slate-100 text-slate-700" },
          ].map((s, i) => (
            <React.Fragment key={s.label}>
              <div className={`px-5 py-3 rounded-xl ${s.color} text-center min-w-[120px]`}>
                <div className="text-sm font-semibold">{s.label}</div>
                <div className="text-xs opacity-70">{s.sub}</div>
              </div>
              {i < 4 && <ArrowRight className="h-4 w-4 text-slate-400" />}
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* Complete Flow */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <h2 className="text-lg md:text-lg font-semibold text-center text-slate-800 mb-10">Complete Flow</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            "Student Uploads Resume", "Resume Parsed & Stored", "Company Posts Job",
            "AI Matches Resume vs Job", "Scores & Shortlists", "HR Reviews Shortlist",
            "HR Selects Candidate", "Notification Sent"
          ].map((step, i) => (
            <div key={step} className="bg-white border border-slate-200 rounded-xl p-4 text-center hover:shadow-md transition-shadow">
              <div className="h-10 w-10 mx-auto rounded-full gradient-blue text-white flex items-center justify-center font-bold mb-2">{i+1}</div>
              <div className="text-xs text-slate-700 font-medium">{step}</div>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">
        © 2026 RecruitAI — Smart Hiring. Better Careers.
      </footer>
    </div>
  );
}

function RoleCard({ to, icon: Icon, title, subtitle, color, testid }) {
  const grads = {
    blue: "from-blue-500 to-blue-700",
    green: "from-emerald-500 to-emerald-700",
    purple: "from-purple-500 to-purple-700",
  };
  return (
    <Link to={to} data-testid={testid} className="group">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
        <div className={`h-14 w-14 rounded-xl bg-gradient-to-br ${grads[color]} text-white flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform`}>
          <Icon className="h-7 w-7" />
        </div>
        <div className="text-xl font-semibold text-slate-900 mb-1">{title}</div>
        <div className="text-sm text-slate-500">({subtitle})</div>
      </div>
    </Link>
  );
}

function Feature({ icon: Icon, title, desc, color }) {
  const bg = { blue: "bg-blue-50 text-blue-600", green: "bg-emerald-50 text-emerald-600", orange: "bg-orange-50 text-orange-600", purple: "bg-purple-50 text-purple-600" };
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-4 hover:border-slate-300 transition">
      <div className={`h-10 w-10 rounded-lg ${bg[color]} flex items-center justify-center shrink-0`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <div className="font-semibold text-slate-900 mb-0.5">{title}</div>
        <div className="text-sm text-slate-500">{desc}</div>
      </div>
    </div>
  );
}
