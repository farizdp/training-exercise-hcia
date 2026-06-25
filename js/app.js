/**
 * app.js — Application bootstrap.
 * Loads data, registers routes, and starts the router.
 */

import { loadData, getQuestions, getDomains, DOMAIN_MAP } from './data.js';
import { addRoute, initRouter, navigate }                 from './router.js';
import { renderHome }                                     from './views/home.js';
import { renderExam }                                     from './views/exam.js';
import { renderResult }                                   from './views/result.js';
import { renderPracticePicker, renderPracticeSession }    from './views/practice.js';
import { renderReview }                                   from './views/review.js';
import { renderFlashcards }                               from './views/flashcards.js';
import { renderStats }                                    from './views/stats.js';
import { renderStudy }                                    from './views/study.js';

const app = document.getElementById('app');

// ── Mobile nav toggle ─────────────────────────────────────────────────────────
const navToggle = document.getElementById('navToggle');
const mainNav   = document.getElementById('mainNav');
navToggle?.addEventListener('click', () => {
  const open = mainNav.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', String(open));
});
// Close nav on link click (mobile)
mainNav?.querySelectorAll('.nav-link').forEach(a => {
  a.addEventListener('click', () => mainNav.classList.remove('open'));
});

// ── Routes ────────────────────────────────────────────────────────────────────

addRoute('/',              ()         => renderHome(app));
addRoute('/exam',          ()         => renderExam(app));
addRoute('/exam/result',   ()         => renderResult(app));
addRoute('/practice',      ()         => renderPracticePicker(app));
addRoute('/practice/:key', ({ key })  => renderPracticeSession(app, key));
addRoute('/review',        ()         => renderReview(app));
addRoute('/flashcards',    ()         => renderFlashcards(app));
addRoute('/stats',         ()         => renderStats(app));
addRoute('/study',         ()         => renderStudy(app, ''));
addRoute('/study/:topic',  ({ topic }) => renderStudy(app, topic));

// ── Boot ──────────────────────────────────────────────────────────────────────

async function boot() {
  try {
    await loadData();

    // Expose a domain → questions index on window so home.js can reference it
    // without a circular import through quiz-engine.
    const byDomain = {};
    for (const q of getQuestions()) {
      const dk = DOMAIN_MAP[q.domain];
      if (dk) (byDomain[dk] ??= []).push(q);
    }
    window.__questionsByDomain = byDomain;

    initRouter();
  } catch (err) {
    console.error('Boot failed:', err);
    app.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <div class="empty-state-icon">⚠️</div>
          <h2>Failed to load question bank</h2>
          <p style="margin-top:var(--space-2);font-size:.9rem;color:var(--text-muted);">${err.message}</p>
          <p style="margin-top:var(--space-3);font-size:.88rem;">
            Make sure you are serving this app over HTTP (not the <code>file://</code> protocol).<br>
            Run: <code>python3 -m http.server 8000</code> then open
            <a href="http://localhost:8000">http://localhost:8000</a>
          </p>
        </div>
      </div>`;
  }
}

boot();
