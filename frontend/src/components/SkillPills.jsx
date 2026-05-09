import React from "react";

export function SkillPill({ skill, variant = "neutral" }) {
  const cls = `skill-pill skill-pill-${variant}`;
  return <span className={cls} data-testid={`skill-pill-${skill}`}>{skill}</span>;
}

export function SkillList({ skills = [], variant = "neutral", empty = "None" }) {
  if (!skills.length) return <span className="text-xs text-slate-400">{empty}</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.map((s) => <SkillPill key={s} skill={s} variant={variant} />)}
    </div>
  );
}
