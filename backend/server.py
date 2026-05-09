from dotenv import load_dotenv
from pathlib import Path

from dotenv import load_dotenv
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import io
import uuid
import re
import math
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal

from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

try:
    import pdfplumber
except Exception:
    pdfplumber = None

# ---------- DB ----------
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="AI Recruitment Platform")
api = APIRouter(prefix="/api")

JWT_ALGO = "HS256"
JWT_SECRET = os.environ['JWT_SECRET']

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ---------- Helpers ----------
def now_iso():
    return datetime.now(timezone.utc).isoformat()

def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()

def verify_password(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode(), h.encode())
    except Exception:
        return False

def create_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id, "email": email, "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "access"
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)

async def get_current_user(request: Request) -> dict:
    auth = request.headers.get("Authorization", "")
    token = None
    if auth.startswith("Bearer "):
        token = auth[7:]
    if not token:
        token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(401, "User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")

def require_role(*roles):
    async def checker(user: dict = Depends(get_current_user)):
        if user.get("role") not in roles:
            raise HTTPException(403, "Forbidden")
        return user
    return checker

# ---------- Models ----------
class RegisterIn(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: Literal["student", "company"]
    # student fields
    education: Optional[str] = None
    graduation_year: Optional[int] = None
    skills: Optional[List[str]] = None
    # company fields
    company_name: Optional[str] = None
    industry: Optional[str] = None

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class JobIn(BaseModel):
    title: str
    description: str
    requirements: List[str]
    experience_required: Optional[float] = 0.0
    location: Optional[str] = "Remote"
    salary_range: Optional[str] = "Competitive"

class ApplicationIn(BaseModel):
    job_id: str

class ShortlistIn(BaseModel):
    job_id: str
    user_id: str
    match_score: float
    shortlisted: bool = True

class NotificationIn(BaseModel):
    user_id: str
    message: str

# ---------- AI Resume Matching ----------
COMMON_SKILLS = [
    "python", "django", "flask", "fastapi", "sql", "postgresql", "mysql", "mongodb",
    "react", "angular", "vue", "node.js", "nodejs", "javascript", "typescript", "html", "css",
    "tailwind", "bootstrap", "git", "github", "docker", "kubernetes", "aws", "azure", "gcp",
    "machine learning", "deep learning", "ml", "ai", "nlp", "tensorflow", "pytorch", "scikit-learn",
    "pandas", "numpy", "data analysis", "data science", "tableau", "power bi", "excel",
    "java", "c++", "c#", ".net", "spring boot", "go", "rust", "ruby", "php", "laravel",
    "rest api", "graphql", "microservices", "ci/cd", "jenkins", "linux", "bash",
    "figma", "ux", "ui", "product management", "agile", "scrum", "jira"
]

def extract_skills_from_text(text: str) -> List[str]:
    text_l = text.lower()
    found = []
    for skill in COMMON_SKILLS:
        pattern = r'\b' + re.escape(skill) + r'\b'
        if re.search(pattern, text_l):
            found.append(skill)
    return sorted(set(found))

def extract_experience_years(text: str) -> float:
    matches = re.findall(r'(\d+\.?\d*)\s*(?:\+)?\s*(?:years?|yrs?)', text.lower())
    if matches:
        return max(float(m) for m in matches)
    return 0.0

def extract_education(text: str) -> str:
    lines = text.split("n")
    for kw in ["b.tech", "btech", "b.e", "bachelor", "m.tech", "mtech", "master", "mba", "phd"]:
        for line in lines:
            if kw in line.lower():
                return line.strip()[:80]
    return "Not specified"

def extract_projects_count(text: str) -> int:
    t = text.lower()
    m = re.search(r'(\d+)\s*(?:major\s+)?projects?', t)
    if m:
        return int(m.group(1))
    return t.count("project")

def tokenize(s: str) -> List[str]:
    return re.findall(r'\b[a-zA-Z][a-zA-Z0-9+.#]*\b', s.lower())

def cosine_match(resume_text: str, job_text: str) -> float:
    """Simple TF cosine similarity."""
    rt = tokenize(resume_text)
    jt = tokenize(job_text)
    if not rt or not jt:
        return 0.0
    from collections import Counter
    rc, jc = Counter(rt), Counter(jt)
    common = set(rc) & set(jc)
    num = sum(rc[w] * jc[w] for w in common)
    den = math.sqrt(sum(v*v for v in rc.values())) * math.sqrt(sum(v*v for v in jc.values()))
    return num / den if den else 0.0

def calculate_match(resume_data: dict, job: dict) -> dict:
    resume_skills = set(s.lower() for s in (resume_data.get("skills") or []))
    job_skills = set(s.lower() for s in (job.get("requirements") or []))

    matched = sorted(resume_skills & job_skills)
    missing = sorted(job_skills - resume_skills)

    skill_score = (len(matched) / len(job_skills) * 100) if job_skills else 0

    # experience component
    exp_required = float(job.get("experience_required") or 0)
    exp_have = float(resume_data.get("experience_years") or 0)
    if exp_required == 0:
        exp_score = 100
    else:
        exp_score = min(exp_have / exp_required, 1.0) * 100

    # text similarity component
    resume_text = " ".join([
        resume_data.get("parsed_text", ""),
        " ".join(resume_data.get("skills") or []),
        resume_data.get("education", ""),
    ])
    job_text = " ".join([job.get("title", ""), job.get("description", ""), " ".join(job.get("requirements") or [])])
    sim = cosine_match(resume_text, job_text) * 100

    match_score = round(0.6 * skill_score + 0.2 * exp_score + 0.2 * sim, 1)
    match_score = min(match_score, 99.0)

    return {
        "match_score": match_score,
        "skills_match": f"{len(matched)}/{max(len(job_skills),1)*10}",
        "skills_match_num": len(matched),
        "skills_match_total": len(job_skills),
        "matched_skills": matched,
        "missing_skills": missing,
    }

# ---------- Auth Routes ----------
@api.post("/auth/register")
async def register(body: RegisterIn):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "Email already registered")
    uid = str(uuid.uuid4())
    user_doc = {
        "id": uid,
        "name": body.name,
        "email": email,
        "password_hash": hash_password(body.password),
        "role": body.role,
        "education": body.education,
        "graduation_year": body.graduation_year,
        "skills": body.skills or [],
        "company_name": body.company_name,
        "industry": body.industry,
        "avatar": None,
        "created_at": now_iso(),
    }
    await db.users.insert_one(user_doc)
    user_doc.pop("password_hash", None)
    user_doc.pop("_id", None)
    token = create_token(uid, email, body.role)
    return {"user": user_doc, "token": token}

@api.post("/auth/login")
async def login(body: LoginIn):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    token = create_token(user["id"], email, user["role"])
    user.pop("password_hash", None)
    user.pop("_id", None)
    return {"user": user, "token": token}

@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user

# ---------- Jobs ----------
@api.post("/jobs")
async def create_job(body: JobIn, user: dict = Depends(require_role("company"))):
    jid = str(uuid.uuid4())
    doc = {
        "id": jid,
        "company_id": user["id"],
        "company_name": user.get("company_name") or user["name"],
        "title": body.title,
        "description": body.description,
        "requirements": body.requirements,
        "experience_required": body.experience_required or 0,
        "location": body.location,
        "salary_range": body.salary_range,
        "status": "Active",
        "created_at": now_iso(),
    }
    await db.jobs.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.get("/jobs")
async def list_jobs(company_id: Optional[str] = None):
    q = {}
    if company_id:
        q["company_id"] = company_id
    jobs = await db.jobs.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    # enrich with applicants count
    for j in jobs:
        j["applicants_count"] = await db.applications.count_documents({"job_id": j["id"]})
        j["shortlisted_count"] = await db.shortlists.count_documents({"job_id": j["id"], "shortlisted": True})
    return jobs

@api.get("/jobs/{job_id}")
async def get_job(job_id: str):
    job = await db.jobs.find_one({"id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(404, "Job not found")
    return job

@api.delete("/jobs/{job_id}")
async def delete_job(job_id: str, user: dict = Depends(require_role("company", "admin"))):
    await db.jobs.delete_one({"id": job_id})
    return {"ok": True}

# ---------- Resumes ----------
@api.post("/resumes/upload")
async def upload_resume(file: UploadFile = File(...), user: dict = Depends(require_role("student"))):
    content = await file.read()
    parsed_text = ""
    if pdfplumber and file.filename.lower().endswith(".pdf"):
        try:
            with pdfplumber.open(io.BytesIO(content)) as pdf:
                for p in pdf.pages:
                    parsed_text += (p.extract_text() or "") + "\n"
        except Exception as e:
            logger.warning(f"PDF parse err: {e}")
            parsed_text = content.decode("utf-8", errors="ignore")
    else:
        parsed_text = content.decode("utf-8", errors="ignore")

    skills = extract_skills_from_text(parsed_text)
    experience = extract_experience_years(parsed_text)
    education = extract_education(parsed_text)
    projects = extract_projects_count(parsed_text)

    rid = str(uuid.uuid4())
    doc = {
        "id": rid,
        "user_id": user["id"],
        "file_url": f"local://{file.filename}",
        "file_name": file.filename,
        "parsed_text": parsed_text[:10000],
        "skills": skills,
        "experience_years": experience,
        "education": education,
        "projects_count": projects,
        "created_at": now_iso(),
    }
    # upsert: replace existing resume for this user
    await db.resumes.delete_many({"user_id": user["id"]})
    await db.resumes.insert_one(doc)

    # also update user skills
    await db.users.update_one({"id": user["id"]}, {"$set": {"skills": skills}})

    doc.pop("_id", None)
    return doc

@api.get("/resumes/me")
async def my_resume(user: dict = Depends(require_role("student"))):
    r = await db.resumes.find_one({"user_id": user["id"]}, {"_id": 0})
    return r

@api.get("/resumes/by-user/{user_id}")
async def resume_by_user(user_id: str, _: dict = Depends(get_current_user)):
    r = await db.resumes.find_one({"user_id": user_id}, {"_id": 0})
    return r

# ---------- AI Screening ----------
@api.get("/jobs/{job_id}/screen")
async def screen_job(job_id: str, user: dict = Depends(get_current_user)):
    """Rank all applicants (or all students if no applications) for a job."""
    job = await db.jobs.find_one({"id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(404, "Job not found")

    # get applicants
    apps = await db.applications.find({"job_id": job_id}, {"_id": 0}).to_list(500)
    user_ids = [a["user_id"] for a in apps]
    resumes = await db.resumes.find({"user_id": {"$in": user_ids}} if user_ids else {}, {"_id": 0}).to_list(500)

    results = []
    for r in resumes:
        u = await db.users.find_one({"id": r["user_id"]}, {"_id": 0, "password_hash": 0})
        if not u:
            continue
        m = calculate_match(r, job)
        results.append({
            "user_id": u["id"],
            "name": u["name"],
            "email": u["email"],
            "education": r.get("education"),
            "experience_years": r.get("experience_years"),
            "projects_count": r.get("projects_count"),
            "skills": r.get("skills") or [],
            **m,
        })
    results.sort(key=lambda x: x["match_score"], reverse=True)
    return {"job": job, "candidates": results}

@api.get("/students/{user_id}/match/{job_id}")
async def student_match(user_id: str, job_id: str, _: dict = Depends(get_current_user)):
    job = await db.jobs.find_one({"id": job_id}, {"_id": 0})
    resume = await db.resumes.find_one({"user_id": user_id}, {"_id": 0})
    if not job:
        raise HTTPException(404, "Job not found")
    if not resume:
        return {"match_score": 0, "matched_skills": [], "missing_skills": job.get("requirements") or []}
    return calculate_match(resume, job)

@api.get("/students/me/matches")
async def my_matches(user: dict = Depends(require_role("student"))):
    resume = await db.resumes.find_one({"user_id": user["id"]}, {"_id": 0})
    jobs = await db.jobs.find({"status": "Active"}, {"_id": 0}).to_list(200)
    results = []
    for j in jobs:
        if resume:
            m = calculate_match(resume, j)
        else:
            m = {"match_score": 0, "matched_skills": [], "missing_skills": j.get("requirements") or []}
        results.append({"job": j, **m})
    results.sort(key=lambda x: x["match_score"], reverse=True)
    return results

@api.get("/students/me/skill-gap")
async def skill_gap(user: dict = Depends(require_role("student"))):
    resume = await db.resumes.find_one({"user_id": user["id"]}, {"_id": 0})
    my_skills = set(s.lower() for s in (resume["skills"] if resume else user.get("skills") or []))
    jobs = await db.jobs.find({"status": "Active"}, {"_id": 0}).to_list(200)
    demanded = {}
    for j in jobs:
        for s in j.get("requirements") or []:
            demanded[s.lower()] = demanded.get(s.lower(), 0) + 1
    missing = [(k, v) for k, v in demanded.items() if k not in my_skills]
    missing.sort(key=lambda x: -x[1])
    return {
        "your_skills": sorted(my_skills),
        "missing_skills": [m[0] for m in missing[:12]],
        "recommended": [{"skill": m[0], "demand": "High" if m[1] >= 3 else "Medium"} for m in missing[:8]]
    }

# ---------- Applications ----------
@api.post("/applications")
async def apply(body: ApplicationIn, user: dict = Depends(require_role("student"))):
    existing = await db.applications.find_one({"job_id": body.job_id, "user_id": user["id"]})
    if existing:
        raise HTTPException(400, "Already applied")
    resume = await db.resumes.find_one({"user_id": user["id"]})
    aid = str(uuid.uuid4())
    doc = {
        "id": aid,
        "user_id": user["id"],
        "job_id": body.job_id,
        "resume_id": resume["id"] if resume else None,
        "status": "Applied",
        "applied_at": now_iso(),
    }
    await db.applications.insert_one(doc)
    # notification to student
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": user["id"],
        "message": f"Applied successfully to a position.",
        "is_read": False, "created_at": now_iso()
    })
    doc.pop("_id", None)
    return doc

@api.get("/applications/me")
async def my_apps(user: dict = Depends(require_role("student"))):
    apps = await db.applications.find({"user_id": user["id"]}, {"_id": 0}).sort("applied_at", -1).to_list(500)
    for a in apps:
        j = await db.jobs.find_one({"id": a["job_id"]}, {"_id": 0})
        a["job"] = j
    return apps

@api.get("/applications/by-job/{job_id}")
async def apps_by_job(job_id: str, _: dict = Depends(get_current_user)):
    apps = await db.applications.find({"job_id": job_id}, {"_id": 0}).to_list(500)
    for a in apps:
        u = await db.users.find_one({"id": a["user_id"]}, {"_id": 0, "password_hash": 0})
        a["user"] = u
    return apps

@api.patch("/applications/{app_id}/status")
async def update_app_status(app_id: str, status: str, user: dict = Depends(require_role("company", "admin"))):
    a = await db.applications.find_one({"id": app_id})
    if not a:
        raise HTTPException(404, "Not found")
    await db.applications.update_one({"id": app_id}, {"$set": {"status": status}})
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": a["user_id"],
        "message": f"Your application status is now: {status}",
        "is_read": False, "created_at": now_iso()
    })
    return {"ok": True}

# ---------- Shortlists ----------
@api.post("/shortlists")
async def create_shortlist(body: ShortlistIn, user: dict = Depends(require_role("company", "admin"))):
    sid = str(uuid.uuid4())
    # remove duplicate
    await db.shortlists.delete_many({"job_id": body.job_id, "user_id": body.user_id})
    doc = {
        "id": sid,
        "job_id": body.job_id,
        "user_id": body.user_id,
        "match_score": body.match_score,
        "shortlisted": body.shortlisted,
        "shortlisted_at": now_iso(),
    }
    await db.shortlists.insert_one(doc)
    if body.shortlisted:
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": body.user_id,
            "message": "Congratulations! You have been shortlisted for a position.",
            "is_read": False, "created_at": now_iso()
        })
    doc.pop("_id", None)
    return doc

@api.get("/shortlists/by-job/{job_id}")
async def shortlist_by_job(job_id: str, _: dict = Depends(get_current_user)):
    sh = await db.shortlists.find({"job_id": job_id, "shortlisted": True}, {"_id": 0}).to_list(500)
    for s in sh:
        u = await db.users.find_one({"id": s["user_id"]}, {"_id": 0, "password_hash": 0})
        s["user"] = u
    return sh

@api.get("/shortlists/company/{company_id}")
async def shortlists_by_company(company_id: str, _: dict = Depends(get_current_user)):
    jobs = await db.jobs.find({"company_id": company_id}, {"_id": 0}).to_list(500)
    job_ids = [j["id"] for j in jobs]
    sh = await db.shortlists.find({"job_id": {"$in": job_ids}, "shortlisted": True}, {"_id": 0}).to_list(500)
    for s in sh:
        u = await db.users.find_one({"id": s["user_id"]}, {"_id": 0, "password_hash": 0})
        s["user"] = u
        s["job"] = next((j for j in jobs if j["id"] == s["job_id"]), None)
    return sh

# ---------- Notifications ----------
@api.get("/notifications/me")
async def my_notifications(user: dict = Depends(get_current_user)):
    n = await db.notifications.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return n

@api.patch("/notifications/{nid}/read")
async def mark_read(nid: str, user: dict = Depends(get_current_user)):
    await db.notifications.update_one({"id": nid, "user_id": user["id"]}, {"$set": {"is_read": True}})
    return {"ok": True}

# ---------- Admin ----------
@api.get("/admin/stats")
async def admin_stats(_: dict = Depends(require_role("admin"))):
    total_users = await db.users.count_documents({"role": "student"})
    total_companies = await db.users.count_documents({"role": "company"})
    total_jobs = await db.jobs.count_documents({})
    total_apps = await db.applications.count_documents({})
    successful_hires = await db.applications.count_documents({"status": "Selected"})
    return {
        "total_users": total_users,
        "total_companies": total_companies,
        "total_jobs": total_jobs,
        "total_applications": total_apps,
        "successful_hires": successful_hires,
    }

@api.get("/admin/applications-overview")
async def apps_overview(_: dict = Depends(require_role("admin"))):
    # group by month from applied_at ISO strings
    apps = await db.applications.find({}, {"_id": 0, "applied_at": 1}).to_list(2000)
    counts = {}
    for a in apps:
        ts = a.get("applied_at")
        if not ts:
            continue
        try:
            dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
            key = dt.strftime("%b")
        except Exception:
            continue
        counts[key] = counts.get(key, 0) + 1
    months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    return [{"month": m, "count": counts.get(m, 0)} for m in months]

@api.get("/admin/companies")
async def recent_companies(_: dict = Depends(require_role("admin"))):
    comps = await db.users.find({"role": "company"}, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(50)
    for c in comps:
        c["jobs_count"] = await db.jobs.count_documents({"company_id": c["id"]})
    return comps

@api.get("/admin/users")
async def all_users(_: dict = Depends(require_role("admin"))):
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(500)
    return users

# ---------- Career Guidance ----------
CAREER_PATHS = {
    "software engineer": ["Frontend Developer", "Backend Developer", "Full Stack Developer"],
    "data scientist": ["Data Analyst", "ML Engineer", "Research Scientist"],
    "designer": ["UI Designer", "UX Designer", "Product Designer"],
}
LEARNING_RESOURCES = [
    {"skill": "react", "title": "React - Complete Guide", "url": "https://react.dev"},
    {"skill": "aws", "title": "AWS for Beginners", "url": "https://aws.amazon.com/training"},
    {"skill": "sql", "title": "SQL Tutorial", "url": "https://sqlzoo.net"},
    {"skill": "docker", "title": "Docker Mastery", "url": "https://docker.com"},
    {"skill": "python", "title": "Python Complete Course", "url": "https://python.org"},
    {"skill": "kubernetes", "title": "Kubernetes in Depth", "url": "https://kubernetes.io"},
]

@api.get("/career/guidance")
async def career_guidance(user: dict = Depends(require_role("student"))):
    gap = await skill_gap(user)
    recs = gap["recommended"]
    resources = [r for r in LEARNING_RESOURCES if r["skill"] in [x["skill"] for x in recs]]
    return {
        "recommended_skills": recs,
        "career_paths": {
            "Software Engineer": ["Frontend Developer", "Backend Developer", "Full Stack Developer"],
            "Data Scientist": ["Data Analyst", "ML Engineer", "AI Researcher"],
        },
        "resources": resources if resources else LEARNING_RESOURCES[:4],
    }

# ---------- Health ----------
@api.get("/")
async def root():
    return {"message": "AI Recruitment Platform API", "status": "running"}

# ---------- Seed Data ----------
async def seed_data():
    # Admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@recruit.ai")
    admin_pw = os.environ.get("ADMIN_PASSWORD", "Admin@123")
    if not await db.users.find_one({"email": admin_email}):
        await db.users.insert_one({
            "id": str(uuid.uuid4()), "email": admin_email, "name": "Platform Admin",
            "password_hash": hash_password(admin_pw), "role": "admin",
            "created_at": now_iso(),
        })
        logger.info(f"Admin seeded: {admin_email}")

    if await db.users.count_documents({"role": "company"}) == 0:
        companies = [
            {"name": "Tech Solutions Inc.", "email": "hr@techsolutions.com", "industry": "Software"},
            {"name": "InnovateX Pvt. Ltd.", "email": "hr@innovatex.com", "industry": "AI"},
            {"name": "Data Minds", "email": "hr@dataminds.com", "industry": "Data"},
            {"name": "CodeWave Pvt. Ltd.", "email": "hr@codewave.com", "industry": "Web"},
        ]
        for c in companies:
            cid = str(uuid.uuid4())
            await db.users.insert_one({
                "id": cid, "email": c["email"], "name": c["name"],
                "company_name": c["name"], "industry": c["industry"],
                "password_hash": hash_password("Company@123"), "role": "company",
                "created_at": now_iso(),
            })

        comps = await db.users.find({"role": "company"}).to_list(10)
        jobs_seed = [
            {"title": "Software Engineer", "description": "Build scalable web applications using modern frameworks. Work on backend APIs and frontend interfaces.",
             "requirements": ["python", "django", "sql", "git", "react"], "experience_required": 2.0, "location": "Bangalore", "salary_range": "12-18 LPA", "company": comps[0]},
            {"title": "Data Analyst", "description": "Analyze business data and build dashboards. Use SQL, Python and BI tools.",
             "requirements": ["python", "sql", "pandas", "tableau", "excel"], "experience_required": 1.5, "location": "Remote", "salary_range": "8-14 LPA", "company": comps[2]},
            {"title": "Frontend Developer", "description": "Craft pixel-perfect UIs with React and TypeScript.",
             "requirements": ["react", "javascript", "typescript", "html", "css"], "experience_required": 1.0, "location": "Hyderabad", "salary_range": "10-16 LPA", "company": comps[0]},
            {"title": "Backend Developer", "description": "Design REST APIs using Node.js and Express. Work with MongoDB and Postgres.",
             "requirements": ["node.js", "javascript", "mongodb", "rest api", "docker"], "experience_required": 2.0, "location": "Pune", "salary_range": "14-20 LPA", "company": comps[3]},
            {"title": "ML Engineer", "description": "Build and deploy ML models at scale.",
             "requirements": ["python", "tensorflow", "pytorch", "aws", "docker"], "experience_required": 3.0, "location": "Bangalore", "salary_range": "18-28 LPA", "company": comps[1]},
        ]
        for j in jobs_seed:
            c = j["company"]
            await db.jobs.insert_one({
                "id": str(uuid.uuid4()), "company_id": c["id"], "company_name": c["name"],
                "title": j["title"], "description": j["description"],
                "requirements": j["requirements"], "experience_required": j["experience_required"],
                "location": j["location"], "salary_range": j["salary_range"],
                "status": "Active", "created_at": now_iso(),
            })

    if await db.users.count_documents({"role": "student"}) == 0:
        students = [
            {"name": "Aman Sharma", "email": "aman@demo.com", "skills": ["python", "django", "sql", "git"], "exp": 2.4, "edu": "B.Tech CSE", "projects": 3},
            {"name": "Priya Verma", "email": "priya@demo.com", "skills": ["react", "node.js", "javascript", "mongodb"], "exp": 2.1, "edu": "B.Tech IT", "projects": 4},
            {"name": "Rohit Singh", "email": "rohit@demo.com", "skills": ["python", "tensorflow", "pytorch", "aws"], "exp": 2.8, "edu": "B.Tech CSE", "projects": 5},
            {"name": "Neha Patel", "email": "neha@demo.com", "skills": ["sql", "tableau", "excel", "python"], "exp": 1.6, "edu": "B.Sc Statistics", "projects": 2},
            {"name": "Rahul Kumar", "email": "rahul@demo.com", "skills": ["python", "django", "sql", "git", "html"], "exp": 1.8, "edu": "B.Tech CSE 2024", "projects": 3},
        ]
        for s in students:
            uid = str(uuid.uuid4())
            await db.users.insert_one({
                "id": uid, "email": s["email"], "name": s["name"],
                "password_hash": hash_password("Student@123"), "role": "student",
                "education": s["edu"], "graduation_year": 2024,
                "skills": s["skills"], "avatar": None, "created_at": now_iso(),
            })
            # create resume
            parsed_text = f"{s['name']} {s['edu']} skills {' '.join(s['skills'])} experience {s['exp']} years {s['projects']} major projects"
            await db.resumes.insert_one({
                "id": str(uuid.uuid4()), "user_id": uid, "file_url": "local://demo.pdf",
                "file_name": f"{s['name'].replace(' ', '_').lower()}.pdf",
                "parsed_text": parsed_text, "skills": s["skills"],
                "experience_years": s["exp"], "education": s["edu"],
                "projects_count": s["projects"], "created_at": now_iso(),
            })

    # Seed applications + shortlists for realistic admin stats
    if await db.applications.count_documents({}) == 0:
        students = await db.users.find({"role": "student"}).to_list(20)
        jobs = await db.jobs.find({}).to_list(20)
        import random
        random.seed(42)
        months = [1, 2, 3, 4, 5, 6]
        year = datetime.now(timezone.utc).year
        for st in students:
            # apply to 2-3 random jobs
            picks = random.sample(jobs, k=min(3, len(jobs)))
            for j in picks:
                m = random.choice(months)
                day = random.randint(1, 28)
                ts = datetime(year, m, day, tzinfo=timezone.utc).isoformat()
                await db.applications.insert_one({
                    "id": str(uuid.uuid4()), "user_id": st["id"], "job_id": j["id"],
                    "resume_id": None, "status": random.choice(["Applied", "Reviewed", "Selected"]),
                    "applied_at": ts,
                })

    logger.info("Seed complete")

app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup():
    try:
        await db.users.create_index("email", unique=True)
        await db.users.create_index("id", unique=True)
        await db.jobs.create_index("id", unique=True)
        await db.resumes.create_index("user_id")
        await db.applications.create_index([("user_id", 1), ("job_id", 1)])
        await seed_data()
    except Exception as e:
        logger.error(f"Startup err: {e}")

@app.on_event("shutdown")
async def shutdown():
    client.close()