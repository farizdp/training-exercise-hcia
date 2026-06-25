/**
 * views/result.js — Exam result page.
 * Reads the completed session from sessionStorage, scores it, persists to
 * localStorage history, then renders: score card, per-domain breakdown, and
 * a full answer review with explanations.
 */

import { scoreExam, grade } from '../quiz-engine.js';
import { mountQuestion }    from '../components/question.js';
import { addExamResult, setLastExamData } from '../store.js';
import { getDomainByKey, DOMAIN_MAP }     from '../data.js';
import { navigate } from '../router.js';

const SESSION_KEY = 'hcia_exam_session';

function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function renderResult(el) {
  const session = loadSession();

  if (!session || !session.submitted) {
    el.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <div class="empty-state-icon">📋</div>
          <p>No completed exam found.</p>
          <a href="#/exam" class="btn btn-primary mt-4">Start an Exam</a>
        </div>
      </div>`;
    return;
  }

  const { questions, answers } = session;
  const result = scoreExam(questions, answers);
  const { score, pass, correct, total, breakdown } = result;

  // Persist result
  const examRecord = {
    date:      new Date().toISOString(),
    score, pass, correct, total, breakdown,
  };
  addExamResult(examRecord);
  setLastExamData({ questions, answers, ...examRecord });

  // Build breakdown rows for each canonical domain that appeared
  const domainRows = Object.entries(breakdown).map(([dk, stats]) => {
    const domainObj = getDomainByKey(dk);
    const name      = domainObj?.title ?? dk;
    const pct       = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
    return { dk, name, pct, stats };
  }).sort((a, b) => a.pct - b.pct); // weakest first

  el.innerHTML = `
    <div class="container">

      <!-- Score card -->
      <div class="result-score-card ${pass ? 'pass' : 'fail'}">
        <div class="result-score-num">${score}</div>
        <div style="font-size:.9rem;color:var(--text-secondary);margin-bottom:var(--space-2);">out of 1000 &nbsp;·&nbsp; Pass mark: 600</div>
        <div class="result-verdict">${pass ? '✅ PASS' : '❌ FAIL'}</div>
        <div class="result-meta">${correct} of ${total} correct &nbsp;·&nbsp; ${Math.round(correct/total*100)}% accuracy</div>
      </div>

      <!-- Domain breakdown -->
      <div class="result-breakdown">
        <h2 class="section-title">Domain Breakdown</h2>
        ${domainRows.map(({ name, pct, stats }) => `
          <div class="result-domain-row">
            <div class="result-domain-name">
              <span>${name}</span>
              <span style="color:${pct >= 60 ? 'var(--color-success)' : 'var(--color-danger)'};">${stats.correct}/${stats.total} (${pct}%)</span>
            </div>
            <div class="result-domain-bar">
              <div class="result-domain-fill ${pct < 60 ? 'below' : ''}" style="width:${pct}%"></div>
            </div>
          </div>
        `).join('')}
      </div>

      <!-- Actions -->
      <div class="flex gap-3 flex-wrap mb-8">
        <a href="#/exam" class="btn btn-primary">Try Again</a>
        <a href="#/practice" class="btn btn-secondary">Practice Weak Domains</a>
        <a href="#/stats" class="btn btn-ghost">View Stats</a>
      </div>

      <!-- Answer review -->
      <h2 class="section-title">Answer Review (${total} questions)</h2>
      <div class="result-review" id="reviewList"></div>

    </div>
  `;

  // Render each question in result mode
  const reviewList = el.querySelector('#reviewList');
  questions.forEach((q, i) => {
    const isCorrect = grade(q, answers[i]);
    const card = document.createElement('div');
    card.className = 'card result-review-item';
    card.style.borderLeft = `4px solid ${isCorrect ? 'var(--color-success)' : 'var(--color-danger)'}`;

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:var(--space-3);';
    header.innerHTML = `
      <span style="font-size:.82rem;font-weight:700;color:var(--text-muted);">Q${i+1}</span>
      <span style="font-size:.82rem;font-weight:700;color:${isCorrect ? 'var(--color-success)' : 'var(--color-danger)'};">
        ${isCorrect ? '✓ Correct' : '✗ Incorrect'}
      </span>`;
    card.appendChild(header);

    const qBody = document.createElement('div');
    const ctrl = mountQuestion(qBody, q, {
      readOnly:      true,
      showAnswer:    true,
      initialAnswer: answers[i],
    });
    ctrl.showFeedback(isCorrect);

    card.appendChild(qBody);
    reviewList.appendChild(card);
  });
}
