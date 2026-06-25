/**
 * views/practice.js — Practice by domain.
 *
 * Route /practice        → domain picker
 * Route /practice/:key   → active practice session for that domain
 */

import { getDomains, getQuestions, getDomainByKey, DOMAIN_MAP } from '../data.js';
import { getDomainStats, updateDomainStats } from '../store.js';
import { grade, shuffle } from '../quiz-engine.js';
import { mountQuestion }  from '../components/question.js';
import { navigate }       from '../router.js';

// ─── Domain picker ────────────────────────────────────────────────────────────

export function renderPracticePicker(el) {
  const domains  = getDomains();
  const stats    = getDomainStats();
  const questions = getQuestions();

  // Build count by domain key
  const countByDomain = {};
  for (const q of questions) {
    const dk = DOMAIN_MAP[q.domain];
    if (dk) countByDomain[dk] = (countByDomain[dk] ?? 0) + 1;
  }

  el.innerHTML = `
    <div class="container">
      <h1 class="page-title">Practice by Domain</h1>
      <p class="page-subtitle">Choose a domain to drill. Questions are randomised each session. Explanations appear after every answer.</p>

      <div class="practice-domain-grid" id="domainGrid"></div>
    </div>
  `;

  const grid = el.querySelector('#domainGrid');

  for (const d of domains) {
    const count = countByDomain[d.key] ?? 0;
    const s     = stats[d.key];
    const pct   = s?.seen ? Math.round((s.correct / s.seen) * 100) : null;

    const card = document.createElement('a');
    card.href = count > 0 ? `#/practice/${d.key}` : '#/practice';
    card.className = 'practice-domain-card';
    if (count === 0) {
      card.style.opacity = '.5';
      card.style.cursor  = 'not-allowed';
      card.onclick = e => e.preventDefault();
    }

    card.innerHTML = `
      <div class="practice-domain-weight">${d.weight}% of exam</div>
      <div class="practice-domain-name">${d.title}</div>
      <div class="practice-domain-blurb">${d.blurb}</div>
      <div style="margin-top:var(--space-2);font-size:.78rem;color:var(--text-muted);">
        ${count > 0 ? `${count} question${count !== 1 ? 's' : ''}` : 'No questions yet'}
        ${pct !== null ? ` &nbsp;·&nbsp; <strong style="color:${pct>=60?'var(--color-success)':'var(--color-danger)'};">${pct}% accuracy</strong>` : ''}
        ${s?.seen ? ` (${s.seen} attempts)` : ''}
      </div>
      ${pct !== null ? `
      <div class="practice-accuracy">
        <div class="practice-accuracy-fill" style="width:${pct}%;background:${pct>=60?'var(--color-success)':'var(--color-danger)'}"></div>
      </div>` : ''}
    `;

    grid.appendChild(card);
  }
}

// ─── Practice session ─────────────────────────────────────────────────────────

export function renderPracticeSession(el, domainKey) {
  const domain = getDomainByKey(domainKey);
  if (!domain) { navigate('/practice'); return; }

  const allQ  = getQuestions().filter(q => DOMAIN_MAP[q.domain] === domainKey);
  if (allQ.length === 0) { navigate('/practice'); return; }

  const questions = shuffle(allQ);
  let idx = 0;
  let sessionCorrect = 0;
  let sessionTotal   = 0;

  function render() {
    el.innerHTML = `
      <div class="container practice-session">
        <div style="display:flex;align-items:center;gap:var(--space-3);margin-bottom:var(--space-6);">
          <a href="#/practice" class="btn btn-ghost btn--sm">← Back</a>
          <div>
            <div style="font-size:.78rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:.05em;font-weight:700;">${domain.weight}% of exam</div>
            <h1 style="font-size:1.3rem;font-weight:800;margin:0;">${domain.title}</h1>
          </div>
          <span style="margin-left:auto;font-size:.85rem;color:var(--text-secondary);" id="sessionScore">0 / 0 correct</span>
        </div>

        <div style="margin-bottom:var(--space-3);">
          <div style="height:4px;background:var(--border-color);border-radius:2px;overflow:hidden;">
            <div id="practiceProgressBar" style="height:100%;background:var(--color-primary);border-radius:2px;transition:width .3s;width:0%"></div>
          </div>
          <div style="font-size:.75rem;color:var(--text-muted);margin-top:4px;">
            <span id="practiceProgressText">Question 1 of ${questions.length}</span>
          </div>
        </div>

        <div class="card" id="practiceQCard" style="margin-bottom:var(--space-4);"></div>

        <div id="feedbackArea"></div>

        <div style="display:flex;gap:var(--space-3);margin-top:var(--space-4);">
          <button id="answerBtn" class="btn btn-primary">Check Answer</button>
          <button id="nextBtn" class="btn btn-ghost" style="display:none;">Next Question →</button>
          <button id="finishBtn" class="btn btn-ghost" style="display:none;">Finish Session</button>
        </div>
      </div>
    `;

    showQuestion();
  }

  function showQuestion() {
    const q = questions[idx];
    const card     = el.querySelector('#practiceQCard');
    const answerBtn = el.querySelector('#answerBtn');
    const nextBtn   = el.querySelector('#nextBtn');
    const finishBtn = el.querySelector('#finishBtn');
    const feedback  = el.querySelector('#feedbackArea');
    const scoreEl   = el.querySelector('#sessionScore');
    const progressBar = el.querySelector('#practiceProgressBar');
    const progressText = el.querySelector('#practiceProgressText');

    progressText.textContent = `Question ${idx + 1} of ${questions.length}`;
    progressBar.style.width  = `${((idx) / questions.length) * 100}%`;
    scoreEl.textContent = `${sessionCorrect} / ${sessionTotal} correct`;

    feedback.innerHTML = '';
    answerBtn.style.display = '';
    nextBtn.style.display   = 'none';
    finishBtn.style.display = 'none';

    const ctrl = mountQuestion(card, q, { readOnly: false });

    answerBtn.onclick = () => {
      const answer    = ctrl.getAnswer();
      const isCorrect = grade(q, answer);

      sessionTotal++;
      if (isCorrect) sessionCorrect++;
      updateDomainStats(domainKey, isCorrect);
      scoreEl.textContent = `${sessionCorrect} / ${sessionTotal} correct`;

      ctrl.showFeedback(isCorrect);

      feedback.innerHTML = `
        <div class="practice-feedback ${isCorrect ? 'correct' : 'incorrect'}">
          ${isCorrect ? '✅ Correct!' : '❌ Incorrect'}
        </div>`;

      answerBtn.style.display = 'none';

      if (idx < questions.length - 1) {
        nextBtn.style.display = '';
      } else {
        finishBtn.style.display = '';
      }

      progressBar.style.width = `${((idx + 1) / questions.length) * 100}%`;
    };

    nextBtn.onclick = () => {
      idx++;
      showQuestion();
    };

    finishBtn.onclick = () => {
      showSummary();
    };
  }

  function showSummary() {
    el.innerHTML = `
      <div class="container">
        <div class="card text-center" style="max-width:480px;margin:0 auto;">
          <div style="font-size:2.5rem;margin-bottom:var(--space-3);">${sessionCorrect >= sessionTotal * .6 ? '🎉' : '📖'}</div>
          <h2 style="font-size:1.5rem;font-weight:800;margin-bottom:var(--space-2);">${domain.title}</h2>
          <div style="font-size:3rem;font-weight:900;color:${sessionCorrect/sessionTotal>=.6?'var(--color-success)':'var(--color-danger)'};">
            ${Math.round(sessionCorrect/sessionTotal*100)}%
          </div>
          <p style="color:var(--text-secondary);margin-bottom:var(--space-6);">${sessionCorrect} of ${sessionTotal} correct</p>
          <div style="display:flex;gap:var(--space-3);justify-content:center;flex-wrap:wrap;">
            <button onclick="window.location.hash='/practice/${domainKey}'" class="btn btn-primary">Practice Again</button>
            <a href="#/practice" class="btn btn-ghost">Other Domains</a>
          </div>
        </div>
      </div>`;
  }

  render();
}
