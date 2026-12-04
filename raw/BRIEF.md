# Content brief: Assistant Professor (Anaesthesiology) interview prep site

Audience: an MD Anaesthesiology with post-MD senior residency, preparing for a faculty
(Assistant Professor) selection-committee interview at a central institute in India
(NEIGRIHMS, Shillong; reusable for AIIMS/PGIMER/JIPMER-type posts). Peer-level, consultant
depth. British/Indian spelling (anaesthesia, oesophagus). Indian context wherever relevant
(drug availability, ISA/AIDAA/ISCCM/IAPC guidance, NMC rules, Indian law).

## Your output
Write ONE JSON FILE PER TOPIC to: /home/user/ap-prep/raw/<domainId>/<topicId>.json
(create the directory). Write each file with the Write tool as soon as that topic is done.
Valid JSON only (UTF-8, double quotes, no comments, no trailing commas). After writing all
files, run: python3 -c "import json,glob;[json.load(open(f)) for f in glob.glob('/home/user/ap-prep/raw/<domainId>/*.json')]"
and fix any file that fails. Do not write anywhere else. Do not build any HTML.

## Topic file schema
{
  "id": "kebab-case-unique-id (prefix with domainId, e.g. airway-das-2025)",
  "domain": "<domainId>",
  "order": 1,                       // integer position within the domain
  "title": "Short topic title",
  "priority": "must" | "should" | "nice",   // must = very likely asked
  "summary": "One sentence: what an examiner wants you to know.",
  "highYield": ["6-10 crisp, fact-dense bullets for 60-second revision"],
  "deep": [                          // 4-9 sections, the consultant-level deep dive
    { "h": "Section heading",
      "p": ["paragraph", "paragraph"],            // optional
      "list": ["bullet", "bullet"],               // optional
      "table": { "head": ["Col A","Col B"], "rows": [["a","b"]] }   // optional
    }
  ],
  "pearls": ["3-6 viva pearls / classic traps / what examiners probe"],
  "guidelines": [ { "name": "Issuing body + title", "year": "2022", "url": "https://..." } ],
  "videos": [ { "title": "…", "source": "channel / organisation", "url": "https://…", "kind": "video" | "search" } ],
  "reading": ["Standard textbook chapter or open-access resource, e.g. 'Miller's Anesthesia, chapter on Airway Management in the Adult' or 'WFSA ATOTW: …'"],
  "questions": [                     // 4-7 per topic, mix of types
    { "type": "viva" | "case" | "opinion" | "recent" | "teaching" | "admin" | "personal",
      "difficulty": 1 | 2 | 3,
      "q": "Question exactly as a panel member would ask it",
      "framework": "One or two sentences: how to structure the answer (e.g. define → classify → manage → what's new).",
      "answer": ["5-9 bullet model answer, in the order you would say it"],
      "pitfalls": ["1-3 things that lose marks"],
      "followups": ["2-4 likely follow-up questions"]
    }
  ]
}

Inline formatting: plain text only, except **double asterisks** for bold. No HTML, no markdown links.

## Quality rules (non-negotiable)
1. Accuracy over volume. Never invent a study, a guideline, a guideline year, a dose, a
   pharmacokinetic constant, or a statistic. If you are not sure, either verify it with a
   web search or leave it out. Where evidence is genuinely unsettled, say so.
2. Name the source for guideline statements inside the text ("DAS 2015", "ASA 2022",
   "Surviving Sepsis 2021"). Check with a web search whether a newer edition exists as of
   December 2026 and use the current one, noting what changed where that is a likely question.
3. Doses: give only standard, widely published doses, with route and units, and state the
   weight scalar when it matters. Paediatric doses must be marked as such.
4. URLs: every guideline and video URL must be one you actually saw in a search/fetch result
   in this session. Never construct or guess a URL. If you could not verify a specific video,
   use a YouTube search link instead with "kind": "search", e.g.
   https://www.youtube.com/results?search_query=awake+fibreoptic+intubation+DAS — that is
   acceptable and preferred over a guessed link. Aim for 1-3 video entries per topic, favouring
   reputable sources (DAS, NYSORA, ASRA, WFSA, AIDAA, ISA, university departments, ABCs of
   Anaesthesia, etc.). Budget your searches: roughly one or two searches per topic.
5. Reading: you cannot open copyrighted textbooks. Point to standard texts (Miller, Barash,
   Stoelting, Morgan & Mikhail, Wylie, Yao & Artusio, Kaplan, Cottrell, Chestnut, Smith's,
   Bonica, Wall & Melzack, Oxford Textbook of Palliative Medicine, Twycross) by book and
   chapter subject only: no edition, chapter or page numbers unless you are certain. Prefer
   open-access material you can verify (StatPearls/NCBI Bookshelf, WFSA Anaesthesia Tutorial
   of the Week, BJA Education, OpenAnesthesia, NYSORA, guideline PDFs).
6. Questions must sound like a real selection committee: a mix of "tell me about",
   case scenarios ("You are the consultant on call…"), "what is new in…", "how would you
   teach a resident…", and "how would you set up… in this department". Model answers are
   what a strong candidate would actually say, structured and committed, not hedged.
7. Depth: this is for a faculty post, not an MBBS exam. Include classifications, numbers
   that matter, mechanisms, controversies, and recent trials where you can attribute them.
8. Finish with a 5-line report: files written, anything you could not verify, any topic you
   dropped. Keep the report short.
