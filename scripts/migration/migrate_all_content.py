# Complete Content Migration Pipeline: BPSC TRE 4.0 English -> TRE English Academy (Web Datasets)
# Preserves D:\Learnings\BPSC_TRE4_English_Complete_Preparation STRICTLY READ-ONLY!
import json, os, random, re, hashlib
from collections import Counter
import pymupdf

SRC_ROOT = r"D:\Learnings\BPSC_TRE4_English_Complete_Preparation\BPSC_TRE4_STUDENT_EDITION_FORMATTED"
SC_ROOT  = r"C:\Users\thaku\.gemini\antigravity\brain\bf3da849-e82e-4bfc-9e4b-9d9f0ba1487f\scratch"
APP_ROOT = r"D:\Learnings\TRE_English_Academy"
DATA_DIR = os.path.join(APP_ROOT, "public", "data")
os.makedirs(os.path.join(DATA_DIR, "questions"), exist_ok=True)
os.makedirs(os.path.join(DATA_DIR, "lessons"), exist_ok=True)
os.makedirs(os.path.join(DATA_DIR, "mocks"), exist_ok=True)
os.makedirs(os.path.join(APP_ROOT, "content"), exist_ok=True)

def wjson(rel_path, obj):
    fp = os.path.join(DATA_DIR, rel_path.replace("/", os.sep))
    os.makedirs(os.path.dirname(fp), exist_ok=True)
    with open(fp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    return os.path.getsize(fp)

def clean(s):
    return re.sub(r'\s+', ' ', str(s or "")).strip()

# --- 1. Migrate 4,794 Unique Practice MCQs into lazy-loaded subject JSON chunks ---
qb_raw = json.load(open(os.path.join(SC_ROOT, "question_bank_v4_master.json"), encoding="utf-8"))
SEC_MAP = {
    "GRM":     ("grammar",         "English Grammar",                  ["6-8", "9-10", "11-12"]),
    "GRM_V4":  ("grammar",         "English Grammar (Advanced)",       ["6-8", "9-10", "11-12"]),
    "VOC":     ("vocabulary",      "Vocabulary & Usage",               ["6-8", "9-10", "11-12"]),
    "RCM":     ("comprehension",   "Reading Comprehension",            ["6-8", "9-10", "11-12"]),
    "QLG":     ("qualifying",      "Qualifying Language",              ["6-8", "9-10", "11-12"]),
    "LIT":     ("literature",      "English Literature",               ["9-10", "11-12"]),
    "LTL":     ("literary-terms",  "Literary Terms & Devices",         ["6-8", "9-10", "11-12"]),
    "PG1112":  ("pg-advanced",     "Criticism, Theory & Linguistics",  ["11-12"]),
    "TXT68":   ("textbooks-68",    "NCERT & SCERT (Classes 6–8)",      ["6-8"]),
    "TXT910":  ("textbooks-910",   "NCERT & SCERT (Classes 9–10)",     ["9-10"]),
    "TXT1112": ("textbooks-1112",  "NCERT & SCERT (Classes 11–12)",    ["11-12"]),
    "TXT":     ("textbooks-shared","School Literature (Shared)",       ["6-8", "9-10", "11-12"]),
    "GST":     ("general-studies", "General Studies",                  ["6-8", "9-10", "11-12"]),
    "GS_V4":   ("general-studies", "General Studies & Bihar/CA",       ["6-8", "9-10", "11-12"]),
}

chunks = {}
q_meta = Counter()
for q in qb_raw:
    sec = q.get("section", "GRM")
    slug, label, levels = SEC_MAP.get(sec, ("grammar", "English Grammar", ["6-8", "9-10", "11-12"]))
    item = {
        "id": q["id"],
        "section": slug,
        "sectionLabel": label,
        "subtopic": clean(q.get("subtopic", label)),
        "levels": levels,
        "difficulty": clean(q.get("difficulty", "Moderate")),
        "stem": re.sub(r'^\[(V\d+|TRE\d+)-[A-Z0-9-]+\]\s*', '', clean(q.get("stem", ""))),
        "options": {k: clean(q["opts"].get(k, "")) for k in ("A", "B", "C", "D", "E")},
        "answer": clean(q.get("ans", "A")),
        "explanation": clean(q.get("exp", "")),
    }
    chunks.setdefault(slug, []).append(item)
    q_meta[slug] += 1

q_index = []
for slug, items in sorted(chunks.items()):
    sz = wjson(f"questions/{slug}.json", items)
    topics = sorted(set(x["subtopic"] for x in items))
    q_index.append({
        "slug": slug,
        "label": items[0]["sectionLabel"],
        "count": len(items),
        "levels": items[0]["levels"],
        "topics": topics[:40],
        "sizeKB": round(sz / 1024, 1),
    })
wjson("questions/index.json", {"total": len(qb_raw), "sections": q_index})
print(f"Migrated MCQs: {len(qb_raw)} across {len(chunks)} lazy chunks")

# --- 2. Migrate 354 Verified Official PYQs ---
pyq_raw = json.load(open(os.path.join(SC_ROOT, "all_verified_pyqs_v2.json"), encoding="utf-8"))
pyqs = []
for i, q in enumerate(pyq_raw, 1):
    lvl = clean(q.get("level", ""))
    lvl_code = "common" if "Common" in lvl else ("6-8" if "6-8" in lvl else ("9-10" if "9-10" in lvl else "11-12"))
    cyc = clean(q.get("cycle", ""))
    yr = 2024 if "2024" in cyc or "TRE-3" in cyc else 2023
    pyqs.append({
        "id": f"PYQ-{yr}-{lvl_code}-{i:03d}",
        "cycle": cyc,
        "year": yr,
        "examDate": clean(q.get("exam_date", "")),
        "level": lvl,
        "levelCode": lvl_code,
        "part": clean(q.get("part", "")),
        "qno": clean(q.get("qno", str(i))),
        "stem": clean(q.get("stem", "")),
        "options": {
            "A": clean(q.get("opt_a", "")),
            "B": clean(q.get("opt_b", "")),
            "C": clean(q.get("opt_c", "")),
            "D": clean(q.get("opt_d", "")),
            "E": clean(q.get("opt_e", "")),
        },
        "answer": clean(q.get("official_ans", "")),
        "topic": clean(q.get("topic", "General")),
        "source": clean(q.get("source", "")),
        "keyStatus": clean(q.get("key_status", "Official Final Answer Key")),
        "verification": clean(q.get("verification", "Verified Official")),
    })

missing_register = [
    {"cycle": "TRE-1 (2023)", "level": "Classes 6–8 (Middle)", "status": "Not Recruited", "note": "BPSC TRE-1 did not conduct Classes 6–8 English recruitment."},
    {"cycle": "TRE-2 (2023)", "level": "Classes 6–8 (Middle)", "status": "Official Key Only", "note": "Official Final Answer Key available; question booklet not openly downloadable."},
    {"cycle": "TRE-3 (2024)", "level": "Classes 6–8 (Middle)", "status": "Official Key Only", "note": "Official Answer Key available; question booklet not openly downloadable."},
    {"cycle": "TRE-2 (2023)", "level": "Classes 9–10 (Secondary)", "status": "Official Key Only", "note": "Official Final Answer Key available; question booklet not openly downloadable."},
    {"cycle": "TRE-3 (2024)", "level": "Classes 9–10 (Secondary)", "status": "Official Key Only", "note": "Official Answer Key available; question booklet not openly downloadable."},
]
wjson("pyqs.json", {"total": len(pyqs), "items": pyqs, "missingRegister": missing_register})
print(f"Migrated PYQs: {len(pyqs)} verified official questions")

# --- 3. Build 30 Full-Length Mock Tests (10 × 150 Qs each for 6-8, 9-10, 11-12) ---
qlg_all = chunks.get("qualifying", [])
qlg_en = [q for q in qlg_all if "English" in q["subtopic"]]
qlg_hi = [q for q in qlg_all if "English" not in q["subtopic"]]
gs_all = chunks.get("general-studies", [])

def take_cyclic(pool, start, n):
    return [pool[(start + k) % len(pool)] for k in range(n)]

mock_pools = {
    "6-8":   ("Classes 6–8 (Middle School)",    chunks["grammar"] + chunks["vocabulary"] + chunks["comprehension"] + chunks["textbooks-68"] + chunks["textbooks-shared"], 101),
    "9-10":  ("Classes 9–10 (Secondary)",       chunks["grammar"] + chunks["vocabulary"] + chunks["comprehension"] + chunks["textbooks-910"] + chunks["literature"][:200] + chunks["literary-terms"], 202),
    "11-12": ("Classes 11–12 (Higher Secondary)", chunks["literature"] + chunks["literary-terms"] + chunks["pg-advanced"] + chunks["textbooks-1112"] + chunks["grammar"][:200], 303),
}

mock_index = []
for lvl, (lvl_lbl, epool, seed) in mock_pools.items():
    rng = random.Random(seed)
    e_r, g_r, qe_r, qh_r = epool[:], gs_all[:], qlg_en[:], qlg_hi[:]
    rng.shuffle(e_r); rng.shuffle(g_r); rng.shuffle(qe_r); rng.shuffle(qh_r)
    for m in range(1, 11):
        mid = f"mock-{lvl}-{m:02d}"
        p1 = take_cyclic(qe_r, (m - 1) * 8, 8) + take_cyclic(qh_r, (m - 1) * 22, 22)
        p2 = take_cyclic(g_r, (m - 1) * 40, 40)
        p3 = take_cyclic(e_r, (m - 1) * 80, 80)
        qs_out = []
        for idx, q in enumerate(p1, 1):
            qs_out.append({**q, "mockNo": idx, "part": "Part-I", "partLabel": "Qualifying Language"})
        for idx, q in enumerate(p2, 31):
            qs_out.append({**q, "mockNo": idx, "part": "Part-II", "partLabel": "General Studies"})
        for idx, q in enumerate(p3, 71):
            qs_out.append({**q, "mockNo": idx, "part": "Part-III", "partLabel": "Subject English"})
        wjson(f"mocks/{mid}.json", {
            "id": mid, "level": lvl, "levelLabel": lvl_lbl, "number": m,
            "title": f"{lvl_lbl} — Full-Length Mock Test {m}",
            "durationMinutes": 150, "totalQuestions": 150, "maxMarks": 150,
            "meritMarks": 120, "qualifyingPass": 9, "negativeMark": 1/3,
            "questions": qs_out,
        })
        mock_index.append({
            "id": mid, "level": lvl, "levelLabel": lvl_lbl, "number": m,
            "title": f"Mock Test {m} ({lvl})",
            "totalQuestions": 150, "durationMinutes": 150, "maxMarks": 150,
        })
wjson("mocks/index.json", {"total": len(mock_index), "mocks": mock_index})
print(f"Built Full-Length Mocks: {len(mock_index)} × 150 Qs")

# --- 4. Build 90 Daily Quizzes (10 Qs each) + 12 Weekly Tests (30 Qs each) ---
all_eng_gs = chunks["grammar"] + chunks["vocabulary"] + chunks["literature"] + chunks["general-studies"]
rng_q = random.Random(404)
pool_q = all_eng_gs[:]; rng_q.shuffle(pool_q)
daily_quizzes = []
for d in range(1, 91):
    qs = take_cyclic(pool_q, (d - 1) * 10, 10)
    daily_quizzes.append({
        "id": f"DQ-{d:02d}", "day": d, "title": f"Day {d} Daily Quiz",
        "questionIds": [q["id"] for q in qs],
        "questions": qs,
    })
weekly_tests = []
for wk in range(1, 13):
    qs = take_cyclic(pool_q, (wk - 1) * 30 + 900, 30)
    weekly_tests.append({
        "id": f"WT-{wk:02d}", "week": wk, "title": f"Week {wk} Sectional Test",
        "questionIds": [q["id"] for q in qs],
        "questions": qs,
    })
wjson("quizzes.json", {"dailyQuizzes": daily_quizzes, "weeklyTests": weekly_tests})
print(f"Built Quizzes: {len(daily_quizzes)} daily + {len(weekly_tests)} weekly")

# --- 5. Extract Vocabulary Entries from 02_Vocabulary_Master_Handbook.pdf ---
vocab_pdf = os.path.join(SRC_ROOT, "02_English_Study_Notes_and_Revision", "02_Vocabulary_Master_Handbook.pdf")
vd = pymupdf.open(vocab_pdf)
vocab_entries = []
seen_words = set()
cur_cat = "High-Frequency Vocabulary"
for pno in range(1, len(vd)):
    pg = vd[pno]
    # Detect category heading
    for l in pg.get_text("text").splitlines():
        ls = l.strip()
        if any(k in ls for k in ("Idioms", "Phrasal Verbs", "One-Word", "Synonyms", "Confusing", "Homophones", "Spelling", "Root Words", "Prefixes", "Collocations")) and len(ls) < 75 and not ls.startswith(("•", "Syn:")):
            cur_cat = clean(ls)
    try:
        tabs = pg.find_tables(strategy="lines_strict").tables
    except Exception:
        tabs = []
    for tab in tabs:
        rows = tab.extract()
        if not rows or len(rows) < 2:
            continue
        hdr = [clean(c).lower() for c in rows[0]]
        for r in rows[1:]:
            cells = [clean(c) for c in r]
            if not cells or not cells[0] or cells[0].lower() in ("word", "idiom", "phrase", "term", "root"):
                continue
            word = cells[0]
            key = word.lower()
            if key in seen_words:
                continue
            seen_words.add(key)
            meaning = cells[1] if len(cells) > 1 else ""
            hindi = cells[2] if len(cells) > 2 else ""
            syn_ant = cells[3] if len(cells) > 3 else ""
            example = cells[4] if len(cells) > 4 else ""
            syn, ant = "", ""
            ms = re.search(r'Syn:\s*([^|]+)', syn_ant, re.I)
            ma = re.search(r'Ant:\s*([^|]+)', syn_ant, re.I)
            if ms: syn = clean(ms.group(1))
            if ma: ant = clean(ma.group(1))
            vocab_entries.append({
                "id": f"VOC-{len(vocab_entries)+1:04d}",
                "word": word,
                "category": cur_cat,
                "meaning": meaning,
                "hindi": hindi,
                "synonyms": syn,
                "antonyms": ant,
                "synAntRaw": syn_ant,
                "example": example,
                "letter": word[0].upper() if word[0].isalpha() else "#",
            })
vd.close()
wjson("vocabulary.json", {"total": len(vocab_entries), "items": vocab_entries})
print(f"Migrated Vocabulary: {len(vocab_entries)} unique entries")

# --- 6. Extract Structured Lessons (HTML blocks + headings + tables!) from Study PDFs ---
def extract_structured_lessons(pdf_rel, module_slug, default_title, levels):
    fp = os.path.join(SRC_ROOT, pdf_rel.replace("/", os.sep))
    doc = pymupdf.open(fp)
    lessons = []
    cur = {"id": f"{module_slug}-01", "title": default_title, "module": module_slug, "levels": levels, "blocks": []}
    def flush():
        if cur["blocks"]:
            lessons.append(cur.copy())
    for pno in range(1 if len(doc) > 3 else 0, len(doc)):
        pg = doc[pno]
        h = pg.rect.height
        tbls = []
        try:
            tf = pg.find_tables(strategy="lines_strict").tables
        except Exception:
            tf = []
        page_items = []
        for t in tf:
            rows = t.extract()
            if not rows or len(rows) < 2:
                continue
            cleaned_rows = [[clean(c) for c in r] for r in rows if any(clean(c) for c in r)]
            if len(cleaned_rows) < 2:
                continue
            tbls.append(t.bbox)
            page_items.append((t.bbox[1], {"type": "table", "headers": cleaned_rows[0], "rows": cleaned_rows[1:]}))
        for b in pg.get_text("dict").get("blocks", []):
            if b.get("type") != 0:
                continue
            bb = b["bbox"]
            if bb[3] < 38 or bb[1] > h - 34:
                continue
            if any(not (bb[2] < tb[0]+2 or bb[0] > tb[2]-2 or bb[3] < tb[1]+2 or bb[1] > tb[3]-2) for tb in tbls):
                continue
            spans = [s for l in b.get("lines", []) for s in l.get("spans", []) if s["text"].strip()]
            if not spans:
                continue
            txt = clean(" ".join("".join(s["text"] for s in l.get("spans", [])) for l in b.get("lines", [])))
            if not txt or re.match(r'^Page \d+ of \d+$', txt, re.I):
                continue
            mx = max(s["size"] for s in spans)
            is_b = any("bold" in s.get("font", "").lower() or (s.get("flags", 0) & 16) for s in spans)
            if (mx >= 15.0 or re.match(r'^Chapter\s+\d+\s*:', txt, re.I)) and len(txt) < 120:
                # Start new chapter lesson if current already has content
                if len(cur["blocks"]) >= 3 and (re.match(r'^Chapter\s+\d+', txt, re.I) or re.match(r'^\d+\.\s+', txt)):
                    flush()
                    cur = {"id": f"{module_slug}-{len(lessons)+1:02d}", "title": txt, "module": module_slug, "levels": levels, "blocks": []}
                else:
                    page_items.append((bb[1], {"type": "h2", "text": txt}))
            elif mx >= 11.8 and is_b and len(txt) < 110:
                page_items.append((bb[1], {"type": "h3", "text": txt}))
            elif any("\u0900" <= ch <= "\u097F" for ch in txt) and len(txt) > 25:
                page_items.append((bb[1], {"type": "hindi", "text": txt}))
            elif txt.startswith(("•", "▪", "- ")):
                pts = [clean(x) for x in re.split(r'\s*[•▪]\s*', txt.lstrip("•▪- ")) if clean(x)]
                page_items.append((bb[1], {"type": "list", "items": pts}))
            else:
                page_items.append((bb[1], {"type": "p", "text": txt}))
        page_items.sort(key=lambda x: x[0])
        for _, blk in page_items:
            cur["blocks"].append(blk)
    flush()
    doc.close()
    # Add reading time estimate
    for ls in lessons:
        words = sum(len(str(b).split()) for b in ls["blocks"])
        ls["readingMinutes"] = max(2, round(words / 180))
    return lessons

LESSON_SPECS = [
    ("02_English_Study_Notes_and_Revision/01_Complete_English_Grammar_Notes.pdf",           "grammar",            "English Grammar",                       ["6-8", "9-10", "11-12"]),
    ("02_English_Study_Notes_and_Revision/05_English_Literature_Notes.pdf",                 "literature",         "English Literature",                    ["9-10", "11-12"]),
    ("02_English_Study_Notes_and_Revision/06_Author_Work_and_Literature_Timeline.pdf",      "timeline",           "Author & Work Timeline",                ["9-10", "11-12"]),
    ("02_English_Study_Notes_and_Revision/07_Literary_Terms_Glossary.pdf",                  "terms",              "Literary Terms & Devices",              ["6-8", "9-10", "11-12"]),
    ("02_English_Study_Notes_and_Revision/08_Advanced_English_Literature_and_Linguistics.pdf","linguistics",      "Criticism, Theory & Linguistics",       ["11-12"]),
    ("02_English_Study_Notes_and_Revision/09_English_Pedagogy_Reference.pdf",               "pedagogy",           "English Pedagogy (Reference)",          ["6-8", "9-10", "11-12"]),
    ("02_English_Study_Notes_and_Revision/03_Reading_Comprehension_Practice.pdf",           "comprehension",      "Reading Comprehension Practice",        ["6-8", "9-10", "11-12"]),
    ("02_English_Study_Notes_and_Revision/04_Advanced_Reading_Comprehension.pdf",           "comprehension-adv",  "Advanced Reading Comprehension",        ["9-10", "11-12"]),
    ("02_English_Study_Notes_and_Revision/10_Last_Minute_Revision_Sheets.pdf",              "revision",           "Last-Minute Revision Sheets",           ["6-8", "9-10", "11-12"]),
    ("03_NCERT_SCERT_and_Textbook_Resources/01_NCERT_and_Bihar_SCERT_Revision_Notes.pdf",   "ncert-scert",        "NCERT & Bihar SCERT Revision",          ["6-8", "9-10", "11-12"]),
    ("08_General_Studies_and_Qualifying_Language/01_General_Studies_Notes_and_Solved_Examples.pdf", "general-studies", "General Studies & Worked Maths",   ["6-8", "9-10", "11-12"]),
    ("08_General_Studies_and_Qualifying_Language/02_Bihar_Special_and_Current_Affairs.pdf", "bihar-ca",           "Bihar Special & Current Affairs",       ["6-8", "9-10", "11-12"]),
    ("08_General_Studies_and_Qualifying_Language/03_Qualifying_Language_Notes.pdf",         "qualifying-language","Qualifying Language Notes",             ["6-8", "9-10", "11-12"]),
    ("01_Syllabus_and_Exam_Pattern/01_Official_Notification_and_Exam_Pattern.pdf",          "exam-info",          "Official Notification & Pattern",       ["6-8", "9-10", "11-12"]),
    ("01_Syllabus_and_Exam_Pattern/02_Three_Level_Official_Syllabus.pdf",                   "syllabus-detail",    "Three-Level Official Syllabus",         ["6-8", "9-10", "11-12"]),
]

lesson_manifest = []
search_entries = []
for rel, slug, title, lvls in LESSON_SPECS:
    ls = extract_structured_lessons(rel, slug, title, lvls)
    sz = wjson(f"lessons/{slug}.json", {"module": slug, "title": title, "levels": lvls, "lessons": ls})
    lesson_manifest.append({"slug": slug, "title": title, "levels": lvls, "count": len(ls), "sizeKB": round(sz / 1024, 1)})
    for item in ls:
        search_entries.append({"t": "lesson", "id": item["id"], "m": slug, "title": item["title"], "sub": title, "route": f"/study/{slug}/{item['id']}"})
    print(f"Lessons [{slug}]: {len(ls)} chapters ({round(sz/1024,1)} KB)")
wjson("lessons/index.json", lesson_manifest)

# Add vocab words & PYQs to global search index (compact!)
for v in vocab_entries:
    search_entries.append({"t": "vocab", "id": v["id"], "title": v["word"], "sub": f"{v['meaning']} | {v['hindi']}", "route": f"/vocabulary?q={v['word']}"})
for q in pyqs:
    search_entries.append({"t": "pyq", "id": q["id"], "title": q["stem"][:95], "sub": f"{q['cycle']} · {q['level']} · {q['topic']}", "route": f"/pyq?q={q['id']}"})
wjson("search-index.json", search_entries)
print(f"Built Search Index: {len(search_entries)} entries")

# --- 7. Build 90-Day Study Plan (720 Hours) ---
plan_days = []
PLAN_PHASES = [
    (1, 15,  "Phase 1: Grammar Foundation",       "grammar",         "02_grammar",  "Common Core"),
    (16, 30, "Phase 2: Advanced Grammar & RC",    "comprehension",   "02_rc",       "Common Core"),
    (31, 45, "Phase 3: Core English Literature",  "literature",      "02_lit",      "9–10 & 11–12"),
    (46, 55, "Phase 4: Modern, American & Indian","literature",      "02_lit",      "9–10 & 11–12"),
    (56, 63, "Phase 5: Criticism, Theory & IPA",  "linguistics",     "02_pg",       "11–12 Special"),
    (64, 72, "Phase 6: NCERT & Bihar SCERT Books","ncert-scert",     "03_ncert",    "All Levels"),
    (73, 77, "Phase 7: Official PYQ Deep Review", "pyq",             "09_pyq",      "All Levels"),
    (78, 86, "Phase 8: Full-Length Mock Marathon","mocks",           "10_mocks",    "All Levels"),
    (87, 90, "Phase 9: Final Revision Sprint",    "revision",        "02_rev",      "All Levels"),
]
for d in range(1, 91):
    ph = next(p for p in PLAN_PHASES if p[0] <= d <= p[1])
    tasks = [
        {"id": f"D{d:02d}-T1", "title": f"Study {ph[2]} lesson block", "category": "Study", "hours": 3.0, "route": f"/study/{ph[3]}" if ph[3] not in ("pyq","mocks") else f"/{ph[3]}"},
        {"id": f"D{d:02d}-T2", "title": "Read original NCERT / Bihar SCERT chapter", "category": "Textbooks", "hours": 1.5, "route": "/study/ncert-scert"},
        {"id": f"D{d:02d}-T3", "title": "General Studies, Maths, Bihar & Current Affairs", "category": "GS & CA", "hours": 1.5, "route": "/study/general-studies"},
        {"id": f"D{d:02d}-T4", "title": f"Daily Quiz (Day {d}) + Mistake Review", "category": "Practice", "hours": 1.0, "route": f"/practice?quiz=DQ-{d:02d}"},
        {"id": f"D{d:02d}-T5", "title": "Vocabulary Flashcards (15–20 words) + Revision", "category": "Vocabulary", "hours": 1.0, "route": "/vocabulary"},
    ]
    plan_days.append({
        "day": d, "week": (d - 1) // 7 + 1, "phase": ph[2], "track": ph[4],
        "plannedHours": 8.0, "vocabTarget": 15, "mcqTarget": 35, "quizId": f"DQ-{d:02d}",
        "tasks": tasks,
    })
wjson("study-plan.json", {"totalDays": 90, "totalHours": 720, "hoursPerDay": 8, "days": plan_days})
print("Built 90-Day Study Plan (720 hours exact)")

# --- 8. Exam Information & Syllabus Matrix ---
exam_info = {
    "examName": "BPSC TRE 4.0 English Teacher Recruitment",
    "lastVerified": "2026-12-29",
    "officialPortal": "https://bpsc.bihar.gov.in/",
    "examDate": None,  # Not Announced — never fabricate!
    "examDateLabel": "Not Announced (check bpsc.bihar.gov.in regularly)",
    "totalQuestions": 150,
    "durationMinutes": 150,
    "maxMarks": 150,
    "meritMarks": 120,
    "optionERule": "Option (E) = Not Attempted. Leaving a question blank without selecting Option E or choosing a wrong answer incurs -1/3 penalty (confirmed from prior TRE-4 notice reference; verify latest corrigendum before exam).",
    "negativeMark": 1/3,
    "sections": [
        {"part": "Part-I", "name": "Qualifying Language", "questions": 30, "marks": 30, "type": "Qualifying (min 9/30 to pass)", "status": "PROVISIONAL split (8 English + 22 Hindi based on historical cycles)"},
        {"part": "Part-II", "name": "General Studies", "questions": 40, "marks": 40, "type": "Merit-Scoring", "status": "CONFIRMED"},
        {"part": "Part-III", "name": "Subject: English", "questions": 80, "marks": 80, "type": "Merit-Scoring", "status": "CONFIRMED"},
    ],
    "levels": [
        {"code": "6-8", "name": "Classes 6–8 (Middle School)", "textbooks": "NCERT Poorvi/Honeycomb/Honeydew + Bihar SCERT Radiance 1–3"},
        {"code": "9-10", "name": "Classes 9–10 (Secondary / TGT)", "textbooks": "NCERT Beehive/Moments/First Flight/Footprints + Bihar SCERT Panorama 1–2"},
        {"code": "11-12", "name": "Classes 11–12 (Higher Secondary / PGT)", "textbooks": "NCERT Hornbill/Snapshots/Flamingo/Vistas + Bihar SCERT Rainbow II & Story of English"},
    ],
}
wjson("exam-info.json", exam_info)

syllabus_items = [
    {"id": "SYL-01", "subject": "Qualifying Language", "topic": "Basic Hindi & English Grammar", "levels": ["6-8","9-10","11-12"], "status": "CONFIRMED", "priority": "Pass Only", "lessonRoute": "/study/qualifying-language", "practiceSlug": "qualifying"},
    {"id": "SYL-02", "subject": "General Studies", "topic": "Elementary Mathematics & Reasoning", "levels": ["6-8","9-10","11-12"], "status": "CONFIRMED", "priority": "High", "lessonRoute": "/study/general-studies", "practiceSlug": "general-studies"},
    {"id": "SYL-03", "subject": "General Studies", "topic": "General Science, History, Geography & Polity", "levels": ["6-8","9-10","11-12"], "status": "CONFIRMED", "priority": "High", "lessonRoute": "/study/general-studies", "practiceSlug": "general-studies"},
    {"id": "SYL-04", "subject": "Bihar & Current Affairs", "topic": "Bihar Special, Census 2011 & 2025–2026 Current Affairs", "levels": ["6-8","9-10","11-12"], "status": "CONFIRMED", "priority": "High", "lessonRoute": "/study/bihar-ca", "practiceSlug": "general-studies"},
    {"id": "SYL-05", "subject": "English Grammar", "topic": "Parts of Speech, Tenses, Articles, Prepositions & Concord", "levels": ["6-8","9-10","11-12"], "status": "CONFIRMED", "priority": "High", "lessonRoute": "/study/grammar", "practiceSlug": "grammar"},
    {"id": "SYL-06", "subject": "English Grammar", "topic": "Voice, Narration, Clauses, Conditionals & Inversion", "levels": ["6-8","9-10","11-12"], "status": "CONFIRMED", "priority": "High", "lessonRoute": "/study/grammar", "practiceSlug": "grammar"},
    {"id": "SYL-07", "subject": "Vocabulary", "topic": "Synonyms, Antonyms, Idioms, Phrasal Verbs & Spellings", "levels": ["6-8","9-10","11-12"], "status": "CONFIRMED", "priority": "High", "lessonRoute": "/vocabulary", "practiceSlug": "vocabulary"},
    {"id": "SYL-08", "subject": "Reading Comprehension", "topic": "Unseen Prose & Poetry Comprehension", "levels": ["6-8","9-10","11-12"], "status": "CONFIRMED", "priority": "High", "lessonRoute": "/comprehension", "practiceSlug": "comprehension"},
    {"id": "SYL-09", "subject": "NCERT & SCERT", "topic": "Classes 6–8 English Readers (Radiance, Honeycomb, Honeydew)", "levels": ["6-8"], "status": "CONFIRMED", "priority": "High", "lessonRoute": "/study/ncert-scert", "practiceSlug": "textbooks-68"},
    {"id": "SYL-10", "subject": "NCERT & SCERT", "topic": "Classes 9–10 English Readers (Panorama, Beehive, First Flight)", "levels": ["9-10"], "status": "CONFIRMED", "priority": "High", "lessonRoute": "/study/ncert-scert", "practiceSlug": "textbooks-910"},
    {"id": "SYL-11", "subject": "NCERT & SCERT", "topic": "Classes 11–12 Readers (Rainbow II, Story of English, Hornbill, Flamingo)", "levels": ["11-12"], "status": "CONFIRMED", "priority": "High", "lessonRoute": "/study/ncert-scert", "practiceSlug": "textbooks-1112"},
    {"id": "SYL-12", "subject": "English Literature", "topic": "History of British, American & Indian English Literature", "levels": ["9-10","11-12"], "status": "PROVISIONAL", "priority": "High", "lessonRoute": "/study/literature", "practiceSlug": "literature"},
    {"id": "SYL-13", "subject": "Literary Terms", "topic": "Figures of Speech, Genres & Poetic Devices", "levels": ["6-8","9-10","11-12"], "status": "PROVISIONAL", "priority": "Medium", "lessonRoute": "/study/terms", "practiceSlug": "literary-terms"},
    {"id": "SYL-14", "subject": "Criticism & Linguistics", "topic": "Literary Criticism, Theory, Phonetics (IPA) & Prosody", "levels": ["11-12"], "status": "HISTORICAL", "priority": "High (11–12)", "lessonRoute": "/study/linguistics", "practiceSlug": "pg-advanced"},
    {"id": "SYL-15", "subject": "Pedagogy", "topic": "English Language Teaching (Supplementary Reference)", "levels": ["6-8","9-10","11-12"], "status": "SUPPLEMENTARY", "priority": "Optional", "lessonRoute": "/study/pedagogy", "practiceSlug": "grammar"},
]
wjson("syllabus.json", syllabus_items)

# --- 9. Save Migration Coverage Report ---
report = {
    "sourceProject": SRC_ROOT,
    "mcqsMigrated": len(qb_raw),
    "mcqSections": {k: len(v) for k, v in chunks.items()},
    "pyqsMigrated": len(pyqs),
    "mockTestsBuilt": len(mock_index),
    "dailyQuizzesBuilt": len(daily_quizzes),
    "weeklyTestsBuilt": len(weekly_tests),
    "vocabularyMigrated": len(vocab_entries),
    "lessonModules": lesson_manifest,
    "searchIndexEntries": len(search_entries),
    "studyPlanDays": 90,
    "studyPlanHours": 720,
}
with open(os.path.join(APP_ROOT, "content", "MIGRATION_REPORT.json"), "w", encoding="utf-8") as f:
    json.dump(report, f, indent=2, ensure_ascii=False)
print("\n=== MIGRATION COMPLETE ===")
print(json.dumps({k: report[k] for k in ["mcqsMigrated","pyqsMigrated","mockTestsBuilt","dailyQuizzesBuilt","weeklyTestsBuilt","vocabularyMigrated","searchIndexEntries"]}, indent=2))
