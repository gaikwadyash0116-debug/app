# AI Recruitment & Career Platform - PRD

## Original Problem Statement
Build a comprehensive AI Recruitment & Career Platform with Company Portal, Student Portal, Admin Dashboard, AI Resume Screening Engine. Implement all 6 database tables (Users, Resumes, Jobs, Applications, Shortlists, Notifications). Use Python-based resume matching algorithm (match score + missing skills). Blue/White/Green theme. Production-ready, fully functional code for project submission.

## Stack (per user choices)
- Backend: FastAPI + MongoDB (motor async)
- Frontend: React 19 + Tailwind + shadcn/ui
- Auth: JWT (Bearer token in localStorage) + bcrypt
- AI: Pure Python TF cosine similarity + skill keyword matching
- Resume parsing: pdfplumber

## Architecture
- 6 MongoDB collections matching the spec exactly:
  - `users` (id, name, email, password_hash, role[student|company|admin], skills, education, etc.)
  - `resumes` (id, user_id, file_url, parsed_text, skills, experience_years, education, projects_count)
  - `jobs` (id, company_id, title, description, requirements, experience_required, status)
  - `applications` (id, user_id, job_id, resume_id, status, applied_at)
  - `shortlists` (id, job_id, user_id, match_score, shortlisted, shortlisted_at)
  - `notifications` (id, user_id, message, is_read, created_at)
- All API routes under `/api` prefix
- Role-based access (student/company/admin) via FastAPI dependency

## What's Implemented (v1, 2026-02)

### Backend
- JWT auth: /api/auth/register (student & company), /login, /me
- Jobs CRUD: POST/GET /api/jobs, GET /api/jobs/{id}, DELETE /api/jobs/{id}, GET /api/jobs/{id}/screen
- Resumes: POST /api/resumes/upload (PDF parsing, skill extraction), GET /api/resumes/me, /by-user/{id}
- Matching: /api/students/me/matches, /students/{user_id}/match/{job_id}, /students/me/skill-gap
- Applications: POST /api/applications, /me, /by-job/{job_id}, PATCH status
- Shortlists: POST /api/shortlists, /by-job/{id}, /company/{id}
- Notifications: GET /api/notifications/me, PATCH /{id}/read
- Admin: /admin/stats, /applications-overview, /companies, /users
- Career guidance: /api/career/guidance (recommended skills, paths, learning resources)
- Seed data on startup: 1 admin, 4 companies, 5 students, 5 jobs, 15 applications, complete demo

### Frontend
- Landing page: hero + 3 role cards + key features grid + system architecture flow + 8-step complete flow diagram
- Auth: login (with one-click demo account fillers), register (student/company tabs)
- **Student Portal** (green theme): dashboard with profile completion %, top job matches, skill gap; profile, applications, matches with apply button, skill-gap analysis, resume upload+parse, notifications
- **Company Portal** (blue theme): dashboard with job postings table + shortlisted candidates, jobs page with new job dialog, applications by job, shortlisted ranking, **AI Screening Engine view** with 4-step flow visual + match score ring + matched/missing skills + ranked candidate table + shortlist action
- **Admin Dashboard** (navy theme): 4 KPI cards (Total Users/Companies/Jobs/Successful Hires), Applications Overview line chart (recharts), Recent Companies list, full users + companies pages

### AI Algorithm
- 60% weighted skill overlap + 20% experience fit + 20% TF-cosine text similarity
- Capped at 99% to feel realistic
- Missing skills computed as job_requirements − resume_skills
- Skill extraction via regex against COMMON_SKILLS dictionary (50+ skills)

### Test credentials
File: `/app/memory/test_credentials.md`
- Admin: admin@recruit.ai / Admin@123
- Students (Student@123): aman@, priya@, rohit@, neha@, rahul@demo.com
- Companies (Company@123): hr@techsolutions, innovatex, dataminds, codewave .com

## Test Results (iteration 1)
- Backend: 24/24 tests passed (100%)
- Frontend: All flows verified end-to-end via screenshot

## P1 / P2 Backlog (deferred)
- P1: Resume PDF download (Resume Builder page is currently informational)
- P1: Email notifications (currently in-app only)
- P1: HR \"Select\" workflow with formal status transitions
- P2: Advanced filters on jobs (location, salary, skills)
- P2: Profile photo uploads, company logos
- P2: Saved jobs / wishlist for students
