/**
 * store.js — localStorage persistence layer.
 * All keys are namespaced under "hcia_ai_v1_" to avoid collisions.
 *
 * Stored data:
 *   exam_history   — array of past exam result objects (newest first)
 *   domain_stats   — per-domain { seen, correct } tallies from practice mode
 *   known_cards    — array of question IDs the user has marked as "known"
 *   last_exam      — full data from the most-recent exam (questions + answers + score)
 */

const NS = 'hcia_ai_v1';

function key(k) { return `${NS}_${k}`; }

function load(k) {
  try {
    const raw = localStorage.getItem(key(k));
    return raw !== null ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function save(k, value) {
  try {
    localStorage.setItem(key(k), JSON.stringify(value));
  } catch {
    // Quota exceeded or private-browsing restriction — silently ignore.
  }
}

// ─── Exam history ────────────────────────────────────────────────────────────

/**
 * @typedef {Object} ExamResult
 * @property {string}  date       — ISO timestamp
 * @property {number}  score      — 0–1000
 * @property {boolean} pass       — score >= 600
 * @property {number}  correct    — number of correct answers
 * @property {number}  total      — total questions
 * @property {Object}  breakdown  — { [domainKey]: { correct, total } }
 */

/** Returns array of past exam results, newest first. */
export function getExamHistory() {
  return load('exam_history') ?? [];
}

/** Prepends a result to exam history (cap at 50 entries). */
export function addExamResult(result) {
  const history = getExamHistory();
  history.unshift(result);
  if (history.length > 50) history.length = 50;
  save('exam_history', history);
}

// ─── Domain stats (practice mode) ────────────────────────────────────────────

/** Returns { [domainKey]: { seen: number, correct: number } }. */
export function getDomainStats() {
  return load('domain_stats') ?? {};
}

/**
 * Records one answered question in practice mode.
 * @param {string}  domainKey — canonical domain key
 * @param {boolean} correct   — whether the answer was correct
 */
export function updateDomainStats(domainKey, correct) {
  const stats = getDomainStats();
  if (!stats[domainKey]) stats[domainKey] = { seen: 0, correct: 0 };
  stats[domainKey].seen   += 1;
  if (correct) stats[domainKey].correct += 1;
  save('domain_stats', stats);
}

/** Resets all domain stats (useful for a fresh start). */
export function clearDomainStats() {
  save('domain_stats', {});
}

// ─── Flashcard "known" set ────────────────────────────────────────────────────

/** Returns a Set of question IDs the user has marked as known. */
export function getKnownCards() {
  return new Set(load('known_cards') ?? []);
}

/** Persists the full known-cards Set. */
export function saveKnownCards(set) {
  save('known_cards', [...set]);
}

// ─── Last exam (for result revisit) ──────────────────────────────────────────

/** Stores the full exam payload so the result page can be re-visited. */
export function setLastExamData(data) {
  save('last_exam', data);
}

/** Returns the last exam payload, or null. */
export function getLastExamData() {
  return load('last_exam');
}
