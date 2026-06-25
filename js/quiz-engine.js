/**
 * quiz-engine.js — Pure question-sampling and grading logic.
 * No DOM access; no side effects beyond returning values.
 */

import { getQuestions, getDomains, DOMAIN_MAP } from './data.js';

// ─── Utilities ────────────────────────────────────────────────────────────────

/** Fisher-Yates shuffle (returns a new array). */
export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ─── Domain index ─────────────────────────────────────────────────────────────

/** Builds { [domainKey]: question[] } from the loaded question bank. */
function buildDomainIndex() {
  const index = {};
  for (const q of getQuestions()) {
    const dk = DOMAIN_MAP[q.domain] ?? 'unknown';
    (index[dk] ??= []).push(q);
  }
  return index;
}

// ─── Exam sampling ────────────────────────────────────────────────────────────

/**
 * Samples a set of exam questions weighted by domain exam-weight, capped by
 * available questions per domain.
 *
 * @param {number} targetCount — desired question count (default 60)
 * @returns {Object[]} shuffled array of question objects
 */
export function sampleExam(targetCount = 60) {
  const domains = getDomains();
  const index   = buildDomainIndex();

  // Compute total weight for domains that actually have questions.
  const totalWeight = domains.reduce((sum, d) => {
    return (index[d.key]?.length ?? 0) > 0 ? sum + d.weight : sum;
  }, 0);

  // First pass: allocate proportionally, clamp to available count.
  const allotments = {};
  let allocated = 0;
  for (const d of domains) {
    const avail = index[d.key]?.length ?? 0;
    if (avail === 0) continue;
    const ideal  = Math.round(targetCount * d.weight / totalWeight);
    const actual = Math.min(ideal, avail);
    allotments[d.key] = actual;
    allocated += actual;
  }

  // Second pass: fill any shortfall from domains with spare questions.
  // Iterate in rounds over domains that still have capacity until the target
  // is met or no more spare questions remain.
  let delta = targetCount - allocated;
  while (delta > 0) {
    const spares = Object.keys(allotments).filter(
      dk => allotments[dk] < (index[dk]?.length ?? 0)
    );
    if (spares.length === 0) break; // bank exhausted
    for (const dk of spares) {
      if (delta <= 0) break;
      allotments[dk]++;
      delta--;
    }
  }

  // Sample from each domain and combine.
  const selected = [];
  for (const [dk, count] of Object.entries(allotments)) {
    const pool = shuffle(index[dk] ?? []);
    selected.push(...pool.slice(0, count));
  }

  return shuffle(selected);
}

// ─── Grading ──────────────────────────────────────────────────────────────────

/**
 * Grades a single question answer.
 *
 * Answer formats by type:
 *   single_answer / true_false        — string key (e.g. "B" or "True")
 *   multiple_answer                   — array of string keys (ALL must be selected, no extras)
 *   short_answer                      — array of strings (order-independent, case-insensitive)
 *   drag_and_drop_ordering            — array of item keys in user's order
 *   drag_and_drop_matching            — { [itemKey]: targetKey }
 *
 * @param {Object} question
 * @param {*}      answer    — user's answer in the format above
 * @returns {boolean}
 */
export function grade(question, answer) {
  if (answer === null || answer === undefined) return false;

  switch (question.type) {
    case 'single_answer':
    case 'true_false':
      return answer === question.correct_answer;

    case 'multiple_answer': {
      if (!Array.isArray(answer) || answer.length === 0) return false;
      const correct = new Set(question.correct_answer);
      const given   = new Set(answer);
      if (correct.size !== given.size) return false;
      for (const c of correct) if (!given.has(c)) return false;
      return true;
    }

    case 'short_answer': {
      const norm = s => String(s).trim().toLowerCase();
      const correct = question.correct_answer.map(norm);
      const given   = (Array.isArray(answer) ? answer : [answer]).map(norm).filter(Boolean);
      if (given.length === 0) return false;
      // Every expected term must be covered by at least one entered value.
      return correct.every(c =>
        given.some(g => g === c || g.includes(c) || c.includes(g))
      );
    }

    case 'drag_and_drop_ordering': {
      if (!Array.isArray(answer)) return false;
      const correct = question.correct_answer;
      if (answer.length !== correct.length) return false;
      return answer.every((v, i) => v === correct[i]);
    }

    case 'drag_and_drop_matching': {
      if (typeof answer !== 'object' || Array.isArray(answer)) return false;
      const correct = question.correct_answer;
      for (const k of Object.keys(correct)) {
        if (answer[k] !== correct[k]) return false;
      }
      return true;
    }

    default:
      return false;
  }
}

// ─── Exam scoring ─────────────────────────────────────────────────────────────

/**
 * Scores a completed exam.
 *
 * @param {Object[]} questions — ordered question array from sampleExam()
 * @param {Array}    answers   — user answers, indexed to match questions[]
 * @returns {{ score, pass, correct, total, breakdown }}
 */
export function scoreExam(questions, answers) {
  const total   = questions.length;
  let   correct = 0;
  const breakdown = {}; // domainKey → { correct, total }

  for (let i = 0; i < questions.length; i++) {
    const q  = questions[i];
    const dk = DOMAIN_MAP[q.domain] ?? 'unknown';
    if (!breakdown[dk]) breakdown[dk] = { correct: 0, total: 0 };
    breakdown[dk].total++;

    if (grade(q, answers[i])) {
      correct++;
      breakdown[dk].correct++;
    }
  }

  const score = Math.round((correct / total) * 1000);
  return { score, pass: score >= 600, correct, total, breakdown };
}
