import html
import sys
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models import (
    Certificate,
    College,
    Department,
    Event,
    EventType,
    GalleryItem,
    Hackathon,
    HackathonScore,
    HackathonSubmission,
    MemberInviteStatus,
    Notification,
    NotificationType,
    ProblemStatement,
    Registration,
    RegistrationStatus,
    Team,
    TeamInviteStatus,
    TeamMember,
    User,
    UserRole,
    Venue,
)


def _generate_svg_banner(filename: str, title: str, subtitle: str, accent_a: str, accent_b: str, tag: str) -> str:
    media_dir = Path(__file__).resolve().parent.parent / "static" / "media"
    media_dir.mkdir(parents=True, exist_ok=True)
    safe_title = html.escape(title)
    safe_sub = html.escape(subtitle)
    safe_tag = html.escape(tag.upper())

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#060913"/>
      <stop offset="55%" stop-color="#0D1426"/>
      <stop offset="100%" stop-color="#111827"/>
    </linearGradient>
    <radialGradient id="glowA" cx="20%" cy="25%" r="55%">
      <stop offset="0%" stop-color="{accent_a}" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="{accent_a}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowB" cx="85%" cy="80%" r="55%">
      <stop offset="0%" stop-color="{accent_b}" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="{accent_b}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#ffffff" stroke-opacity="0.04" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glowA)"/>
  <rect width="1200" height="630" fill="url(#glowB)"/>
  <circle cx="980" cy="140" r="140" fill="none" stroke="{accent_a}" stroke-opacity="0.22" stroke-width="1.5"/>
  <circle cx="980" cy="140" r="92" fill="none" stroke="{accent_b}" stroke-opacity="0.28" stroke-width="1.5"/>
  <rect x="72" y="72" width="230" height="40" rx="20" fill="{accent_a}" fill-opacity="0.16" stroke="{accent_a}" stroke-opacity="0.55"/>
  <text x="187" y="98" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16" font-weight="700" fill="#E2E8F0" text-anchor="middle" letter-spacing="2">{safe_tag}</text>
  <text x="72" y="290" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="52" font-weight="800" fill="#F8FAFC">{safe_title}</text>
  <text x="72" y="348" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="25" font-weight="400" fill="#94A3B8">{safe_sub}</text>
  <rect x="72" y="490" width="380" height="4" rx="2" fill="{accent_a}"/>
  <text x="72" y="545" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="20" font-weight="600" fill="#CBD5E1">SAPTHAGIRI NPS UNIVERSITY  •  CAMPUSX</text>
</svg>"""
    (media_dir / filename).write_text(svg, encoding="utf-8")
    return f"/static/media/{filename}"


def seed_database(reset: bool = False) -> None:
    if reset:
        Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        if db.query(College).count() > 0 and not reset:
            print("Database already contains data. Skipping seed (pass --reset to recreate).")
            return

        now = datetime.now(timezone.utc)
        today = date.today()
        demo_pw = hash_password("Password@123")

        # 1. Colleges
        snpsu = College(
            name="Sapthagiri NPS University",
            code="SNPSU",
            location="Chikkasandra, Hesaraghatta Main Road, Bengaluru 560057",
        )
        snpsu_smd = College(
            name="SNPSU School of Management & Design",
            code="SNPSU-SMD",
            location="Innovation Block, Sapthagiri Campus, Bengaluru",
        )
        db.add_all([snpsu, snpsu_smd])
        db.flush()

        # 2. Departments
        dept_cs = Department(name="Computer Science & Engineering", code="CS", college_id=snpsu.id)
        dept_aiml = Department(name="Artificial Intelligence & Machine Learning", code="AIML", college_id=snpsu.id)
        dept_ise = Department(name="Information Science & Engineering", code="ISE", college_id=snpsu.id)
        dept_ece = Department(name="Electronics & Communication Engineering", code="ECE", college_id=snpsu.id)
        dept_design = Department(name="Product Design & Tech Management", code="PDM", college_id=snpsu_smd.id)
        db.add_all([dept_cs, dept_aiml, dept_ise, dept_ece, dept_design])
        db.flush()

        # 3. Venues
        v_auditorium = Venue(
            name="SNPSU Main Auditorium",
            capacity=600,
            location="Academic Block A, Ground Floor",
            amenities="4K Laser Projection, Dolby Atmos Audio, Stage Lighting, Live Stream Rig",
            college_id=snpsu.id,
        )
        v_turing = Venue(
            name="Turing AI Innovation Lab",
            capacity=160,
            location="CS & AI Block, 3rd Floor",
            amenities="GPU Workstations, High-Speed Mesh Wi-Fi, Dual Display Pods",
            college_id=snpsu.id,
        )
        v_lovelace = Venue(
            name="Ada Lovelace Seminar Hall",
            capacity=220,
            location="ISE Research Wing, 2nd Floor",
            amenities="Smart Podium, Interactive Whiteboards, Acoustic Paneling",
            college_id=snpsu.id,
        )
        v_aryabhata = Venue(
            name="Aryabhata Makerspace",
            capacity=120,
            location="Innovation Center, East Wing",
            amenities="3D Printers, IoT Benches, Soldering Stations, 24x7 Power Backup",
            college_id=snpsu.id,
        )
        v_convention = Venue(
            name="Visvesvaraya Convention Center",
            capacity=450,
            location="Central Quad, Sapthagiri Campus",
            amenities="Modular Exhibition Booths, Pitch Stage, Judge Suites",
            college_id=snpsu.id,
        )
        v_studio = Venue(
            name="Horizon Design Studio",
            capacity=100,
            location="Management & Design Tower, 4th Floor",
            amenities="Collaborative Tables, Display Walls, Prototyping Kits",
            college_id=snpsu_smd.id,
        )
        db.add_all([v_auditorium, v_turing, v_lovelace, v_aryabhata, v_convention, v_studio])
        db.flush()

        # 4. Users across all 5 roles
        u_super = User(
            email="superadmin@snpsu.edu.in",
            full_name="Dr. Vikramaditya Rao",
            password_hash=demo_pw,
            role=UserRole.SUPER_ADMIN,
            college_id=snpsu.id,
            dept_id=dept_cs.id,
        )
        u_admin = User(
            email="admin@snpsu.edu.in",
            full_name="Meenakshi Deshmukh",
            password_hash=demo_pw,
            role=UserRole.COLLEGE_ADMIN,
            college_id=snpsu.id,
            dept_id=dept_ise.id,
        )
        u_org1 = User(
            email="organizer@snpsu.edu.in",
            full_name="Siddharth Kulkarni",
            password_hash=demo_pw,
            role=UserRole.ORGANIZER,
            college_id=snpsu.id,
            dept_id=dept_cs.id,
        )
        u_org2 = User(
            email="aiml.lead@snpsu.edu.in",
            full_name="Nandini Hegde",
            password_hash=demo_pw,
            role=UserRole.ORGANIZER,
            college_id=snpsu.id,
            dept_id=dept_aiml.id,
        )
        u_teacher1 = User(
            email="dr.sharma@snpsu.edu.in",
            full_name="Dr. Arvind Sharma",
            password_hash=demo_pw,
            role=UserRole.TEACHER,
            college_id=snpsu.id,
            dept_id=dept_aiml.id,
        )
        u_teacher2 = User(
            email="prof.nair@snpsu.edu.in",
            full_name="Prof. Kavitha Nair",
            password_hash=demo_pw,
            role=UserRole.TEACHER,
            college_id=snpsu.id,
            dept_id=dept_ise.id,
        )

        # Students
        s_aarav = User(
            email="aarav.cs@snpsu.edu.in",
            full_name="Aarav Verma",
            password_hash=demo_pw,
            role=UserRole.STUDENT,
            college_id=snpsu.id,
            dept_id=dept_cs.id,
            roll_no="1SG23CS001",
            year=3,
        )
        s_diya = User(
            email="diya.aiml@snpsu.edu.in",
            full_name="Diya Krishnan",
            password_hash=demo_pw,
            role=UserRole.STUDENT,
            college_id=snpsu.id,
            dept_id=dept_aiml.id,
            roll_no="1SG23AI014",
            year=3,
        )
        s_rohan = User(
            email="rohan.ise@snpsu.edu.in",
            full_name="Rohan Shetty",
            password_hash=demo_pw,
            role=UserRole.STUDENT,
            college_id=snpsu.id,
            dept_id=dept_ise.id,
            roll_no="1SG23IS027",
            year=3,
        )
        s_meera = User(
            email="meera.cs@snpsu.edu.in",
            full_name="Meera Iyer",
            password_hash=demo_pw,
            role=UserRole.STUDENT,
            college_id=snpsu.id,
            dept_id=dept_cs.id,
            roll_no="1SG23CS042",
            year=2,
        )
        s_karthik = User(
            email="karthik.aiml@snpsu.edu.in",
            full_name="Karthik Gowda",
            password_hash=demo_pw,
            role=UserRole.STUDENT,
            college_id=snpsu.id,
            dept_id=dept_aiml.id,
            roll_no="1SG23AI031",
            year=4,
        )
        s_ananya = User(
            email="ananya.ise@snpsu.edu.in",
            full_name="Ananya Menon",
            password_hash=demo_pw,
            role=UserRole.STUDENT,
            college_id=snpsu.id,
            dept_id=dept_ise.id,
            roll_no="1SG23IS009",
            year=2,
        )

        all_users = [
            u_super, u_admin, u_org1, u_org2, u_teacher1, u_teacher2,
            s_aarav, s_diya, s_rohan, s_meera, s_karthik, s_ananya,
        ]
        db.add_all(all_users)
        db.flush()

        # 5. 18 Diverse Events (No overlapping venue/date/time!)
        event_specs = [
            # Hackathons (4)
            dict(
                name="Sapthagiri HackVerse 2026",
                description="Flagship 36-hour national collegiate hackathon by the Department of CS featuring tracks in Agentic AI, Cloud Infrastructure, and FinTech.",
                type=EventType.HACKATHON,
                offset_days=6,
                start=time(9, 0),
                end=time(21, 0),
                dl_hours=36,
                venue=v_convention,
                capacity=320,
                dept=dept_cs,
                college=snpsu,
                org=u_org1,
                accent=("#3B82F6", "#8B5CF6"),
            ),
            dict(
                name="Neurathon AI/ML Sprint",
                description="Build next-gen multimodal LLM workflows, RAG pipelines, and edge computer vision models on campus GPU clusters.",
                type=EventType.HACKATHON,
                offset_days=10,
                start=time(9, 30),
                end=time(20, 30),
                dl_hours=48,
                venue=v_turing,
                capacity=150,
                dept=dept_aiml,
                college=snpsu,
                org=u_org2,
                accent=("#8B5CF6", "#EC4899"),
            ),
            dict(
                name="CyberShield ISE CTF & Buildathon",
                description="24-hour defensive security challenge and secure-by-design application sprint hosted by ISE Cybersecurity Club.",
                type=EventType.HACKATHON,
                offset_days=14,
                start=time(10, 0),
                end=time(21, 0),
                dl_hours=120,
                venue=v_lovelace,
                capacity=180,
                dept=dept_ise,
                college=snpsu,
                org=u_org1,
                accent=("#06B6D4", "#3B82F6"),
            ),
            dict(
                name="SmartCampus IoT & Edge Hack",
                description="Hardware-software co-design hackathon solving real sustainability and energy optimization challenges across SNPSU.",
                type=EventType.HACKATHON,
                offset_days=19,
                start=time(9, 0),
                end=time(19, 30),
                dl_hours=240,
                venue=v_aryabhata,
                capacity=100,
                dept=dept_ece,
                college=snpsu,
                org=u_org2,
                accent=("#10B981", "#3B82F6"),
            ),
            # Workshops (5)
            dict(
                name="Agentic Systems & LangGraph Deep Dive",
                description="Hands-on engineering workshop building deterministic multi-agent tool orchestration with FastAPI and evaluation harnesses.",
                type=EventType.WORKSHOP,
                offset_days=3,
                start=time(10, 0),
                end=time(16, 0),
                dl_hours=24,
                venue=v_turing,
                capacity=120,
                dept=dept_aiml,
                college=snpsu,
                org=u_org2,
                accent=("#6366F1", "#3B82F6"),
            ),
            dict(
                name="Kubernetes & Zero-Downtime CI/CD Lab",
                description="Deploy containerized FastAPI & React microservices on Kubernetes with automated Canary rollouts and Prometheus metrics.",
                type=EventType.WORKSHOP,
                offset_days=5,
                start=time(14, 0),
                end=time(17, 30),
                dl_hours=54,
                venue=v_lovelace,
                capacity=160,
                dept=dept_cs,
                college=snpsu,
                org=u_org1,
                accent=("#3B82F6", "#06B6D4"),
            ),
            dict(
                name="Full-Stack TypeScript & Design Systems",
                description="Craft accessible, glassmorphic React UI systems with Tailwind CSS, Framer Motion, and strict Zod schema contracts.",
                type=EventType.WORKSHOP,
                offset_days=8,
                start=time(10, 0),
                end=time(15, 0),
                dl_hours=110,
                venue=v_studio,
                capacity=90,
                dept=dept_design,
                college=snpsu_smd,
                org=u_org1,
                accent=("#8B5CF6", "#3B82F6"),
            ),
            dict(
                name="Distributed PostgreSQL & Query Tuning",
                description="Deep dive into indexing strategies, B-tree vs GIN indexes, connection pooling, and conflict-free scheduling queries.",
                type=EventType.WORKSHOP,
                offset_days=12,
                start=time(11, 0),
                end=time(16, 0),
                dl_hours=180,
                venue=v_turing,
                capacity=110,
                dept=dept_ise,
                college=snpsu,
                org=u_org1,
                accent=("#0EA5E9", "#6366F1"),
            ),
            dict(
                name="RISC-V & Embedded Rust Boot Camp",
                description="Bare-metal firmware development on modern RISC-V microcontrollers with memory-safe Rust abstractions.",
                type=EventType.WORKSHOP,
                offset_days=16,
                start=time(10, 0),
                end=time(16, 30),
                dl_hours=260,
                venue=v_aryabhata,
                capacity=90,
                dept=dept_ece,
                college=snpsu,
                org=u_org2,
                accent=("#14B8A6", "#3B82F6"),
            ),
            # Tech Talks (3)
            dict(
                name="Scaling Inference at 100k RPS",
                description="Principal ML Systems Architect keynote on speculative decoding, KV-cache quantization, and GPU cluster scheduling.",
                type=EventType.TECH_TALK,
                offset_days=4,
                start=time(15, 0),
                end=time(17, 30),
                dl_hours=40,
                venue=v_auditorium,
                capacity=500,
                dept=dept_aiml,
                college=snpsu,
                org=u_org2,
                accent=("#8B5CF6", "#06B6D4"),
            ),
            dict(
                name="Zero-Trust Architecture in FinTech",
                description="Architectural lessons from securing high-throughput payment rails against modern supply-chain threats.",
                type=EventType.TECH_TALK,
                offset_days=9,
                start=time(14, 0),
                end=time(16, 30),
                dl_hours=140,
                venue=v_auditorium,
                capacity=450,
                dept=dept_ise,
                college=snpsu,
                org=u_org1,
                accent=("#3B82F6", "#10B981"),
            ),
            dict(
                name="Product Leadership for Student Founders",
                description="From campus hackathon prototype to seed-funded developer tool: product discovery, pricing, and GTM.",
                type=EventType.TECH_TALK,
                offset_days=15,
                start=time(11, 0),
                end=time(13, 30),
                dl_hours=250,
                venue=v_studio,
                capacity=95,
                dept=dept_design,
                college=snpsu_smd,
                org=u_org1,
                accent=("#F59E0B", "#8B5CF6"),
            ),
            # Symposiums (2)
            dict(
                name="Sapthagiri CS Research Symposium 2026",
                description="Annual undergraduate paper presentations, poster demos, and faculty panels in Systems, Compilers, and Cloud.",
                type=EventType.SYMPOSIUM,
                offset_days=11,
                start=time(9, 30),
                end=time(17, 30),
                dl_hours=168,
                venue=v_convention,
                capacity=400,
                dept=dept_cs,
                college=snpsu,
                org=u_org1,
                accent=("#3B82F6", "#8B5CF6"),
            ),
            dict(
                name="ISE Cloud & Data Conclave",
                description="Inter-departmental showcase of big-data pipelines, observability stacks, and student capstone projects.",
                type=EventType.SYMPOSIUM,
                offset_days=17,
                start=time(9, 30),
                end=time(17, 0),
                dl_hours=280,
                venue=v_lovelace,
                capacity=200,
                dept=dept_ise,
                college=snpsu,
                org=u_org1,
                accent=("#06B6D4", "#6366F1"),
            ),
            # Seminars (2)
            dict(
                name="Responsible AI & Model Governance",
                description="Evaluating bias, red-teaming generative models, and compliance frameworks for enterprise AI deployment.",
                type=EventType.SEMINAR,
                offset_days=7,
                start=time(10, 0),
                end=time(13, 0),
                dl_hours=96,
                venue=v_lovelace,
                capacity=190,
                dept=dept_aiml,
                college=snpsu,
                org=u_org2,
                accent=("#A855F7", "#3B82F6"),
            ),
            dict(
                name="Open Source Maintainer Roadmap",
                description="How to make impactful upstream contributions to CNCF, Python, and React ecosystems while in university.",
                type=EventType.SEMINAR,
                offset_days=13,
                start=time(14, 0),
                end=time(16, 30),
                dl_hours=210,
                venue=v_turing,
                capacity=140,
                dept=dept_cs,
                college=snpsu,
                org=u_org1,
                accent=("#22C55E", "#3B82F6"),
            ),
            # Cultural (2)
            dict(
                name="Sapthagiri TechUtsav Night",
                description="Grand evening of live synthwave performances, projection-mapped stage visuals, and hackathon awards celebration.",
                type=EventType.CULTURAL,
                offset_days=18,
                start=time(17, 30),
                end=time(21, 30),
                dl_hours=300,
                venue=v_auditorium,
                capacity=580,
                dept=dept_cs,
                college=snpsu,
                org=u_org1,
                accent=("#EC4899", "#8B5CF6"),
            ),
            dict(
                name="Design & Motion Showcase 2026",
                description="Interactive UI/UX exhibition, digital art installations, and rapid design-jam showcase at SMD.",
                type=EventType.CULTURAL,
                offset_days=20,
                start=time(15, 0),
                end=time(19, 0),
                dl_hours=340,
                venue=v_studio,
                capacity=100,
                dept=dept_design,
                college=snpsu_smd,
                org=u_org2,
                accent=("#F43F5E", "#3B82F6"),
            ),
        ]

        created_events: list[Event] = []
        for idx, spec in enumerate(event_specs, start=1):
            banner_url = _generate_svg_banner(
                f"event_{idx}.svg",
                spec["name"][:36],
                f"{spec['dept'].name} • {spec['venue'].name}",
                spec["accent"][0],
                spec["accent"][1],
                spec["type"].value.replace("_", " "),
            )
            ev = Event(
                name=spec["name"],
                description=spec["description"],
                type=spec["type"],
                event_date=today + timedelta(days=spec["offset_days"]),
                start_time=spec["start"],
                end_time=spec["end"],
                registration_deadline=now + timedelta(hours=spec["dl_hours"]),
                venue_id=spec["venue"].id,
                capacity=spec["capacity"],
                dept_id=spec["dept"].id,
                college_id=spec["college"].id,
                organizer_id=spec["org"].id,
                banner_url=banner_url,
                is_published=True,
            )
            db.add(ev)
            created_events.append(ev)

        db.flush()

        # 6. Hackathons & Problem Statements
        hackathon_events = [e for e in created_events if e.type == EventType.HACKATHON]
        hackathons: list[Hackathon] = []
        ps_bank = [
            [
                ("PS-CS01", "Autonomous Campus Energy Grid", "Build an AI forecasting and load-balancing engine for university microgrids.", "Climate & IoT", "Advanced"),
                ("PS-CS02", "Zero-Latency Doubt Resolution Copilot", "Create an interactive multimodal lecture assistant grounded in syllabus PDFs.", "EdTech AI", "Intermediate"),
                ("PS-CS03", "Decentralized Academic Credential Vault", "Tamper-evident credential issuance and instant QR verification for universities.", "FinTech & Trust", "Intermediate"),
            ],
            [
                ("PS-AI01", "Multilingual Kannada-English Voice Tutor", "Low-latency speech-to-speech tutoring agent for STEM concepts.", "Voice & NLP", "Advanced"),
                ("PS-AI02", "Automated Code Review & Security Agent", "AST-aware PR reviewer detecting OWASP vulnerabilities in student repos.", "DevTools AI", "Intermediate"),
                ("PS-AI03", "Early Crop Disease Edge Vision", "Quantized vision transformer running offline on mobile devices.", "Edge AI", "Beginner"),
            ],
            [
                ("PS-IS01", "Real-Time Phishing URL Sandbox", "Headless inspection & behavioral classifier for campus email links.", "Cybersecurity", "Advanced"),
                ("PS-IS02", "Privacy-Preserving Telemetry Hub", "Differential-privacy analytics pipeline for student wellness dashboards.", "Data Engineering", "Intermediate"),
                ("PS-IS03", "API Drift & Contract Monitor", "Automated OpenAPI regression detector for campus microservices.", "Cloud & DevOps", "Intermediate"),
            ],
            [
                ("PS-EC01", "Smart Lab Occupancy & HVAC Controller", "BLE + mmWave presence sensing for automated lab power conservation.", "Embedded Systems", "Intermediate"),
                ("PS-EC02", "Autonomous Rover Navigation Stack", "SLAM-based indoor corridor delivery prototype for campus mail.", "Robotics", "Advanced"),
                ("PS-EC03", "Solar Telemetry LoRaWAN Mesh", "Long-range low-power sensor network across rooftop solar arrays.", "Green Tech", "Intermediate"),
            ],
        ]

        all_problem_statements: list[list[ProblemStatement]] = []
        for idx, ev in enumerate(hackathon_events):
            h = Hackathon(
                event_id=ev.id,
                min_team_size=2,
                max_team_size=4,
                submission_deadline=datetime.combine(ev.event_date, ev.end_time, tzinfo=timezone.utc),
                rules="Teams must consist of 2–4 Sapthagiri NPS University students. All code must be pushed to a public GitHub repository before the submission deadline.",
            )
            db.add(h)
            db.flush()
            hackathons.append(h)

            ps_list = []
            for code, title, desc, track, diff in ps_bank[idx]:
                ps = ProblemStatement(
                    hackathon_id=h.id,
                    code=code,
                    title=title,
                    description=desc,
                    track=track,
                    difficulty=diff,
                )
                db.add(ps)
                ps_list.append(ps)
            db.flush()
            all_problem_statements.append(ps_list)

        # 7. Registrations across events for realistic Recharts analytics
        student_pool = [s_aarav, s_diya, s_rohan, s_meera, s_karthik, s_ananya]
        for idx, ev in enumerate(created_events):
            # Register subset of students to vary utilization across events
            count = 3 + (idx % 4)
            for s in student_pool[:count]:
                status_val = RegistrationStatus.ATTENDED if idx in (0, 4, 9) else RegistrationStatus.REGISTERED
                db.add(
                    Registration(
                        user_id=s.id,
                        event_id=ev.id,
                        status=status_val,
                        attended_at=now - timedelta(days=1) if status_val == RegistrationStatus.ATTENDED else None,
                    )
                )
        db.flush()

        # 8. Teams & Invitations for Hackathons
        # Team 1: NeuralForge (HackVerse) - Aarav (leader), Diya, Rohan (accepted) + Meera (PENDING invite!)
        t1 = Team(name="NeuralForge", event_id=hackathon_events[0].id, leader_id=s_aarav.id, invite_status=TeamInviteStatus.OPEN)
        t2 = Team(name="QuantumPulse", event_id=hackathon_events[0].id, leader_id=s_karthik.id, invite_status=TeamInviteStatus.OPEN)
        # Team 3: TensorTitans (Neurathon) - Diya (leader), Karthik (accepted) + Aarav (PENDING invite!)
        t3 = Team(name="TensorTitans", event_id=hackathon_events[1].id, leader_id=s_diya.id, invite_status=TeamInviteStatus.OPEN)
        db.add_all([t1, t2, t3])
        db.flush()

        db.add_all([
            TeamMember(team_id=t1.id, user_id=s_aarav.id, invite_status=MemberInviteStatus.ACCEPTED, invited_by_id=s_aarav.id, responded_at=now),
            TeamMember(team_id=t1.id, user_id=s_diya.id, invite_status=MemberInviteStatus.ACCEPTED, invited_by_id=s_aarav.id, responded_at=now),
            TeamMember(team_id=t1.id, user_id=s_rohan.id, invite_status=MemberInviteStatus.ACCEPTED, invited_by_id=s_aarav.id, responded_at=now),
            TeamMember(team_id=t1.id, user_id=s_meera.id, invite_status=MemberInviteStatus.PENDING, invited_by_id=s_aarav.id),

            TeamMember(team_id=t2.id, user_id=s_karthik.id, invite_status=MemberInviteStatus.ACCEPTED, invited_by_id=s_karthik.id, responded_at=now),
            TeamMember(team_id=t2.id, user_id=s_ananya.id, invite_status=MemberInviteStatus.ACCEPTED, invited_by_id=s_karthik.id, responded_at=now),

            TeamMember(team_id=t3.id, user_id=s_diya.id, invite_status=MemberInviteStatus.ACCEPTED, invited_by_id=s_diya.id, responded_at=now),
            TeamMember(team_id=t3.id, user_id=s_karthik.id, invite_status=MemberInviteStatus.ACCEPTED, invited_by_id=s_diya.id, responded_at=now),
            TeamMember(team_id=t3.id, user_id=s_aarav.id, invite_status=MemberInviteStatus.PENDING, invited_by_id=s_diya.id),
        ])

        # Link registrations to teams
        for uid, tid in [(s_aarav.id, t1.id), (s_diya.id, t1.id), (s_rohan.id, t1.id), (s_karthik.id, t2.id), (s_ananya.id, t2.id)]:
            reg = db.query(Registration).filter(Registration.user_id == uid, Registration.event_id == hackathon_events[0].id).first()
            if reg:
                reg.team_id = tid
            else:
                db.add(Registration(user_id=uid, event_id=hackathon_events[0].id, team_id=tid, status=RegistrationStatus.REGISTERED))

        # 9. Hackathon Submissions & Judge Scores (Leaderboard!)
        sub1 = HackathonSubmission(
            hackathon_id=hackathons[0].id,
            team_id=t1.id,
            problem_statement_id=all_problem_statements[0][0].id,
            title="GridPulse AI — Campus Microgrid Optimizer",
            description="Predictive transformer forecasting rooftop solar generation and dynamic HVAC load shedding across Sapthagiri Campus blocks.",
            github_url="https://github.com/snpsu-campusx/gridpulse-ai",
            presentation_url="https://docs.google.com/presentation/d/gridpulse-demo",
            demo_url="https://gridpulse.campusx.dev",
        )
        sub2 = HackathonSubmission(
            hackathon_id=hackathons[0].id,
            team_id=t2.id,
            problem_statement_id=all_problem_statements[0][1].id,
            title="SyllabusCopilot — Grounded Lecture RAG",
            description="Hybrid BM25 + dense retrieval assistant indexing VTU/SNPSU course handouts with slide citation timestamps.",
            github_url="https://github.com/snpsu-campusx/syllabus-copilot",
            presentation_url="https://docs.google.com/presentation/d/syllabus-copilot",
        )
        sub3 = HackathonSubmission(
            hackathon_id=hackathons[1].id,
            team_id=t3.id,
            problem_statement_id=all_problem_statements[1][0].id,
            title="VaniSTEM — Kannada-English Voice Tutor",
            description="Streaming Whisper + lightweight Gemma edge tutor answering STEM questions fluently in Kannada and English.",
            github_url="https://github.com/snpsu-campusx/vanistem-voice",
            presentation_url="https://docs.google.com/presentation/d/vanistem-deck",
        )
        db.add_all([sub1, sub2, sub3])
        db.flush()

        db.add_all([
            HackathonScore(
                submission_id=sub1.id,
                judge_id=u_teacher1.id,
                innovation_score=24.0,
                technical_score=23.5,
                impact_score=24.0,
                presentation_score=22.5,
                total_score=94.0,
                feedback="Exceptional telemetry simulation and clean FastAPI + time-series forecasting pipeline.",
            ),
            HackathonScore(
                submission_id=sub1.id,
                judge_id=u_teacher2.id,
                innovation_score=23.0,
                technical_score=24.0,
                impact_score=23.5,
                presentation_score=23.0,
                total_score=93.5,
                feedback="Production-ready architecture with measurable campus energy savings.",
            ),
            HackathonScore(
                submission_id=sub2.id,
                judge_id=u_teacher1.id,
                innovation_score=22.0,
                technical_score=22.0,
                impact_score=21.5,
                presentation_score=22.0,
                total_score=87.5,
                feedback="Strong citation accuracy and fast latency.",
            ),
            HackathonScore(
                submission_id=sub3.id,
                judge_id=u_teacher1.id,
                innovation_score=24.5,
                technical_score=23.0,
                impact_score=24.0,
                presentation_score=23.5,
                total_score=95.0,
                feedback="Standout regional-language accessibility and crisp live demo.",
            ),
        ])

        # 10. Gallery Items (6 approved + 2 pending Admin approval)
        gallery_specs = [
            (created_events[0], dept_cs, u_org1, "Opening Keynote & Team Formation at Visvesvaraya Convention Center", True, "#3B82F6", "#8B5CF6"),
            (created_events[1], dept_aiml, u_org2, "GPU Cluster Benchmarking during Neurathon Sprint", True, "#8B5CF6", "#EC4899"),
            (created_events[4], dept_aiml, s_diya, "Hands-on Agentic Workflow Architecture Session", True, "#6366F1", "#06B6D4"),
            (created_events[5], dept_cs, s_aarav, "Kubernetes Live Deployment Workshop in Ada Lovelace Hall", True, "#3B82F6", "#10B981"),
            (created_events[12], dept_cs, u_org1, "CS Research Poster Presentations & Faculty Panel", True, "#0EA5E9", "#8B5CF6"),
            (created_events[16], dept_cs, s_meera, "TechUtsav Projection Mapping Rehearsal", True, "#EC4899", "#8B5CF6"),
            (created_events[2], dept_ise, s_rohan, "CyberShield Blue-Team War Room Setup (Pending Approval)", False, "#06B6D4", "#3B82F6"),
            (created_events[3], dept_ece, s_karthik, "Aryabhata Makerspace IoT Rover Prototype (Pending Approval)", False, "#10B981", "#3B82F6"),
        ]
        for idx, (ev, dept, uploader, caption, approved, ca, cb) in enumerate(gallery_specs, start=1):
            url = _generate_svg_banner(
                f"gallery_{idx}.svg",
                caption[:34],
                f"{ev.name} • Dept of {dept.code}",
                ca,
                cb,
                "CAMPUS GALLERY",
            )
            db.add(
                GalleryItem(
                    media_url=url,
                    caption=caption,
                    event_id=ev.id,
                    dept_id=dept.id,
                    uploaded_by_id=uploader.id,
                    admin_approved=approved,
                )
            )

        # 11. Verified Certificates
        db.add_all([
            Certificate(
                certificate_uid="CAMPUSX-SNPSU-2026-A1B2C3",
                user_id=s_aarav.id,
                event_id=created_events[4].id,
                role_label="Workshop Participant",
            ),
            Certificate(
                certificate_uid="CAMPUSX-SNPSU-2026-D4E5F6",
                user_id=s_aarav.id,
                event_id=created_events[9].id,
                role_label="Attendee",
            ),
            Certificate(
                certificate_uid="CAMPUSX-SNPSU-2026-G7H8J9",
                user_id=s_diya.id,
                event_id=created_events[4].id,
                role_label="Top Performer",
            ),
        ])

        # 12. Real-time Notifications seeded
        db.add_all([
            Notification(
                user_id=s_aarav.id,
                title="Team Invitation: TensorTitans",
                message="Diya Krishnan invited you to join team 'TensorTitans' for Neurathon AI/ML Sprint.",
                type=NotificationType.TEAM_INVITE,
                link="/dashboard/teams",
                is_read=False,
            ),
            Notification(
                user_id=s_aarav.id,
                title="Certificate Issued: Agentic Systems & LangGraph Deep Dive",
                message="Your verified certificate (CAMPUSX-SNPSU-2026-A1B2C3) is ready to download.",
                type=NotificationType.CERTIFICATE,
                link="/dashboard/certificates",
                is_read=False,
            ),
            Notification(
                user_id=s_meera.id,
                title="Team Invitation: NeuralForge",
                message="Aarav Verma invited you to join team 'NeuralForge' for Sapthagiri HackVerse 2026.",
                type=NotificationType.TEAM_INVITE,
                link="/dashboard/teams",
                is_read=False,
            ),
            Notification(
                user_id=s_diya.id,
                title="Submission Scored: GridPulse AI",
                message="Dr. Arvind Sharma and Prof. Kavitha Nair evaluated GridPulse AI on the HackVerse leaderboard.",
                type=NotificationType.SUBMISSION,
                link="/hackathons",
                is_read=False,
            ),
        ])

        db.commit()
        print(f"Seeded Sapthagiri NPS University CAMPUSX database with {len(created_events)} events successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    reset_flag = "--reset" in sys.argv
    seed_database(reset=reset_flag)
