#!/usr/bin/env python3
"""Merge raw/<domain>/*.json topic files into data/<domain>.json and data/index.json."""
import json, glob, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
DOMAINS = [
    ("airway", "Difficult airway", "Prediction, guidelines, rescue techniques and special situations.", True),
    ("pain", "Pain medicine", "Mechanisms, acute pain, chronic pain and interventional practice.", True),
    ("palliative", "Palliative care", "Symptom control, end-of-life care, communication, Indian law and policy.", True),
    ("clinical", "Perioperative and clinical anaesthesia", "Pre-op risk, comorbidities, regional, fluids, blood and crises.", False),
    ("subspec", "Subspecialty anaesthesia", "Obstetric, paediatric, neuro, cardiothoracic, trauma, transplant and more.", False),
    ("icu", "Critical care and resuscitation", "Ventilation, sepsis, organ support, resuscitation and ICU organisation.", False),
    ("basic", "Applied basic sciences and equipment", "Physiology, pharmacology, physics, the workstation and monitoring.", False),
    ("academic", "Teacher, researcher, administrator", "Education, research, statistics, law, management, the institute and you.", False),
    ("mywork", "Your own work", "Defending your thesis and publications before the committee.", False),
]
TYPES = {"viva", "case", "opinion", "recent", "teaching", "admin", "personal"}
PRI = {"must", "should", "nice"}


def strs(v):
    if v is None:
        return []
    if isinstance(v, str):
        return [v]
    return [str(x) for x in v if x is not None and str(x).strip()]


def clean_topic(t, dom, path, problems):
    t["domain"] = dom
    t["id"] = re.sub(r"[^a-z0-9-]", "-", str(t.get("id") or os.path.basename(path)[:-5]).lower())
    t["title"] = str(t.get("title", t["id"]))
    if t.get("priority") not in PRI:
        t["priority"] = "should"
    try:
        t["order"] = int(t.get("order", 999))
    except Exception:
        t["order"] = 999
    t["summary"] = str(t.get("summary", ""))
    for k in ("highYield", "pearls", "reading"):
        t[k] = strs(t.get(k))
    deep = []
    for s in t.get("deep") or []:
        if not isinstance(s, dict):
            continue
        sec = {"h": str(s.get("h", ""))}
        if s.get("p"):
            sec["p"] = strs(s["p"])
        if s.get("list"):
            sec["list"] = strs(s["list"])
        tb = s.get("table")
        if isinstance(tb, dict) and tb.get("rows"):
            sec["table"] = {"head": strs(tb.get("head")), "rows": [strs(r) for r in tb["rows"] if isinstance(r, list)]}
        deep.append(sec)
    t["deep"] = deep
    links = []
    for key in ("guidelines", "videos"):
        out = []
        for g in t.get(key) or []:
            if not isinstance(g, dict):
                continue
            url = str(g.get("url", "")).strip()
            if url and not url.startswith("https://") and not url.startswith("http://"):
                problems.append(f"{t['id']}: bad url {url!r}")
                url = ""
            g = {k: str(v) for k, v in g.items() if v is not None}
            g["url"] = url
            out.append(g)
        t[key] = out
    qs = []
    for i, q in enumerate(t.get("questions") or []):
        if not isinstance(q, dict) or not q.get("q"):
            continue
        qs.append({
            "id": f"{t['id']}-q{i+1}",
            "type": q.get("type") if q.get("type") in TYPES else "viva",
            "difficulty": q.get("difficulty") if q.get("difficulty") in (1, 2, 3) else 2,
            "q": str(q["q"]),
            "framework": str(q.get("framework", "")),
            "answer": strs(q.get("answer")),
            "pitfalls": strs(q.get("pitfalls")),
            "followups": strs(q.get("followups")),
        })
    t["questions"] = qs
    if len(deep) < 3:
        problems.append(f"{t['id']}: only {len(deep)} deep sections")
    if len(qs) < 3:
        problems.append(f"{t['id']}: only {len(qs)} questions")
    return t


def main():
    os.makedirs(os.path.join(ROOT, "data"), exist_ok=True)
    index = {"domains": []}
    problems, seen = [], set()
    nt = nq = 0
    for dom, title, blurb, focus in DOMAINS:
        topics = []
        for path in sorted(glob.glob(os.path.join(ROOT, "raw", dom, "*.json"))):
            try:
                t = json.load(open(path, encoding="utf-8"))
            except Exception as e:
                problems.append(f"INVALID JSON {path}: {e}")
                continue
            t = clean_topic(t, dom, path, problems)
            if t["id"] in seen:
                problems.append(f"duplicate id {t['id']}")
                continue
            seen.add(t["id"])
            topics.append(t)
        topics.sort(key=lambda t: (t["order"], t["title"]))
        json.dump({"id": dom, "topics": topics}, open(os.path.join(ROOT, "data", dom + ".json"), "w", encoding="utf-8"),
                  ensure_ascii=False, separators=(",", ":"))
        index["domains"].append({
            "id": dom, "title": title, "blurb": blurb, "focus": focus,
            "topics": [{"id": t["id"], "title": t["title"], "priority": t["priority"], "summary": t["summary"],
                        "nq": len(t["questions"])} for t in topics],
        })
        nt += len(topics)
        nq += sum(len(t["questions"]) for t in topics)
        print(f"{dom:11s} {len(topics):3d} topics {sum(len(t['questions']) for t in topics):4d} questions")
    index["counts"] = {"topics": nt, "questions": nq}
    json.dump(index, open(os.path.join(ROOT, "data", "index.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("TOTAL", nt, "topics", nq, "questions")
    for p in problems:
        print("PROBLEM:", p)


if __name__ == "__main__":
    main()
