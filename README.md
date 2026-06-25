# HCIA-AI Exam Trainer

A browser-based study tool for the **Huawei Certified ICT Associate — Artificial Intelligence (HCIA-AI)** certification exam. No build step, no framework — just open it with a local HTTP server and start studying.

---

## Features

| Mode | Description |
|---|---|
| 🎓 **Exam Simulation** | 90-minute timed mock exam. 60 questions sampled across 9 domains by official exam weight. Scored out of 1000 — pass at 600. All-or-nothing grading, auto-submit on timeout. |
| 📚 **Practice by Domain** | Drill one topic at a time. Immediate correct/incorrect feedback and explanation after every answer. Cumulative session score tracked. |
| 🔍 **Review** | Browse all 60 questions filtered by domain or type. Correct answers and explanations always visible. |
| 🃏 **Flashcards** | Card-flip drill. Mark cards as known (persisted across sessions). Filter by domain, shuffle the deck, hide already-known cards. |
| 📊 **Stats** | Exam history table, per-domain accuracy bars, weak-area suggestions, pass rate. All data stored in `localStorage`. |
| 📖 **Study Notes** | Browsable outline of the official HCIA-AI content material. |

---

## Exam Details

| Field | Value |
|---|---|
| Duration | 90 minutes |
| Questions | 50–70 (this trainer uses 60) |
| Scoring | 0–1000 points |
| Pass mark | 600 |
| Question types | Single answer, Multiple answer, True/False, Fill-in-the-blank, Drag & drop (ordering), Drag & drop (matching) |

### Domain Weightings

| Domain | Weight |
|---|---|
| AI Overview | 10% |
| Machine Learning Overview | 20% |
| Deep Learning Overview | 20% |
| Mainstream AI Development Frameworks | 18% |
| Comprehensive AI Experiment | 17% |
| Huawei AI Computing Platform Atlas | 5% |
| Huawei Cloud Enterprise Intelligence (EI) | 5% |
| Huawei AI Development Framework MindSpore | 3% |
| Huawei Open AI Platform for Smart Devices | 2% |

---

## Getting Started

The app uses ES modules, so it **must** be served over HTTP (not `file://`).

```bash
# Clone
git clone git@github.com:farizdp/training-exercise-hcia.git
cd training-exercise-hcia

# Serve (any static server works)
python3 -m http.server 8000

# Open
open http://localhost:8000
```

Other server options:

```bash
npx serve .          # Node-based
npx http-server .    # Alternative
```

---

## Project Structure

```
.
├── index.html                              # App shell (single HTML entry point)
├── css/
│   └── styles.css                          # All styling — design tokens, layout, components
├── js/
│   ├── app.js                              # Bootstrap: loads data, registers routes
│   ├── data.js                             # Fetches & caches question bank + domains
│   ├── store.js                            # localStorage persistence layer
│   ├── router.js                           # Minimal hash-based SPA router
│   ├── quiz-engine.js                      # Sampling, grading, scoring logic
│   ├── components/
│   │   └── question.js                     # Universal question renderer (all 6 types)
│   └── views/
│       ├── home.js                         # Landing page
│       ├── exam.js                         # Timed exam mode
│       ├── result.js                       # Score card + answer review
│       ├── practice.js                     # Practice by domain
│       ├── review.js                       # Browse all questions
│       ├── flashcards.js                   # Flashcard drill
│       ├── stats.js                        # Progress dashboard
│       └── study.js                        # Study notes
├── data/
│   └── domains.json                        # 9 exam domains with weights and descriptions
└── hcia_ai_question_bank_with_explanations.json   # 60 practice questions
```

---

## Question Bank

- **60 questions** covering all 9 exam domains
- All 6 official question types represented
- Every question includes a detailed explanation
- Questions are practice material generated from the official exam outline — **not** official Huawei exam dumps

> ⚠️ **Atlas** and **Smart Devices** domains currently have no questions in the bank. The exam sampler skips them and redistributes their weight proportionally. Contributions welcome.

---

## Data Persistence

All progress is stored in your browser's `localStorage` under the key prefix `hcia_ai_v1_`. Nothing is sent to any server. Clear browser storage to reset completely.

| Key | What's stored |
|---|---|
| `exam_history` | Past exam results (score, breakdown, date) — up to 50 entries |
| `domain_stats` | Per-domain seen/correct counts from practice mode |
| `known_cards` | Flashcard IDs marked as "known" |
| `last_exam` | Full question + answer data from the most recent exam |

---

## Tech Stack

- **Vanilla JS** — ES modules, no framework, no bundler
- **CSS custom properties** — design tokens for consistent theming
- **Hash router** — `#/exam`, `#/practice/:domain`, etc.
- **HTML5 Drag and Drop API** — for ordering/matching question types (click-to-place fallback included)
