/**
 * views/home.js — Landing page.
 * Shows the hero, mode tiles, domain overview, and quick stats.
 */

import { getDomains, getQuestions } from '../data.js';
import { getExamHistory, getDomainStats } from '../store.js';
import { navigate } from '../router.js';

export function renderHome(el) {
  const domains  = getDomains();
  const total    = getQuestions().length;
  const history  = getExamHistory();
  const domStats = getDomainStats();

  const lastExam = history[0] ?? null;

  el.innerHTML = `
    <div class="container--wide">

      <!-- Hero -->
      <div class="home-hero">
        <h1>HCIA-AI Exam Trainer</h1>
        <p>Practice with ${total} questions across all 9 exam domains. Simulate the real exam, drill by topic, or flip through flashcards.</p>
        <a href="#/exam" class="btn btn-primary btn--lg">Start Mock Exam →</a>
      </div>

      <!-- Quick stats ribbon (only if history exists) -->
      ${lastExam ? `
      <div class="card card--flat mb-6" style="background:var(--bg-card);display:flex;gap:var(--space-6);flex-wrap:wrap;align-items:center;">
        <div>
          <div style="font-size:.78rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:.05em;font-weight:700;">Last Exam</div>
          <div style="font-size:1.6rem;font-weight:900;color:${lastExam.pass ? 'var(--color-success)' : 'var(--color-danger)'};">${lastExam.score} <span style="font-size:.9rem;font-weight:600;">/1000</span></div>
        </div>
        <div>
          <div style="font-size:.78rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:.05em;font-weight:700;">Attempts</div>
          <div style="font-size:1.6rem;font-weight:900;color:var(--text-primary);">${history.length}</div>
        </div>
        <div>
          <div style="font-size:.78rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:.05em;font-weight:700;">Pass Rate</div>
          <div style="font-size:1.6rem;font-weight:900;color:var(--text-primary);">${Math.round((history.filter(h => h.pass).length / history.length) * 100)}%</div>
        </div>
        <a href="#/stats" class="btn btn-ghost btn--sm" style="margin-left:auto;">View full stats →</a>
      </div>
      ` : ''}

      <!-- Mode tiles -->
      <h2 class="section-title">Study Modes</h2>
      <div class="mode-grid mb-8">
        <a href="#/exam" class="mode-card">
          <span class="mode-card-icon">🎓</span>
          <div class="mode-card-title">Exam Simulation</div>
          <div class="mode-card-desc">90-minute timed mock exam. Scored out of 1000. Pass at 600.</div>
        </a>
        <a href="#/practice" class="mode-card">
          <span class="mode-card-icon">📚</span>
          <div class="mode-card-title">Practice by Domain</div>
          <div class="mode-card-desc">Drill one topic at a time with immediate feedback.</div>
        </a>
        <a href="#/review" class="mode-card">
          <span class="mode-card-icon">🔍</span>
          <div class="mode-card-title">Review</div>
          <div class="mode-card-desc">Browse all questions with answers and explanations.</div>
        </a>
        <a href="#/flashcards" class="mode-card">
          <span class="mode-card-icon">🃏</span>
          <div class="mode-card-title">Flashcards</div>
          <div class="mode-card-desc">Quick-recall card flips. Mark cards as known.</div>
        </a>
        <a href="#/stats" class="mode-card">
          <span class="mode-card-icon">📊</span>
          <div class="mode-card-title">Stats</div>
          <div class="mode-card-desc">Track your progress, accuracy, and weak areas.</div>
        </a>
        <a href="#/study" class="mode-card">
          <span class="mode-card-icon">📖</span>
          <div class="mode-card-title">Study Notes</div>
          <div class="mode-card-desc">Browse the official exam content outline.</div>
        </a>
      </div>

      <!-- Domain overview -->
      <h2 class="section-title">Exam Domains</h2>
      <div class="domain-overview">
        ${domains.map(d => {
          const s    = domStats[d.key];
          const pct  = s?.seen ? Math.round((s.correct / s.seen) * 100) : null;
          const qs   = getQuestions().filter(q => {
            // circular import avoided — we re-derive here from the question domain
            // by importing DOMAIN_MAP at the top-level
            return true; // shown as total
          }).length;
          // Count questions per domain using window.__DOMAIN_MAP__ set up in app.js
          const count = (window.__questionsByDomain?.[d.key] ?? []).length;
          return `
          <div class="domain-card" style="border-left-color: ${domainColor(d.key)};">
            <div class="domain-card-title">${d.title}</div>
            <div class="domain-card-blurb">${d.blurb}</div>
            <div class="domain-card-meta">
              <span><strong>${d.weight}%</strong> weight</span>
              <span>${count > 0 ? `${count} Q` : '<em>no Q yet</em>'}</span>
              ${pct !== null ? `<span style="color:${pct >= 60 ? 'var(--color-success)' : 'var(--color-danger)'};">${pct}% accuracy</span>` : ''}
            </div>
          </div>`;
        }).join('')}
      </div>

    </div>
  `;
}

const DOMAIN_COLORS = {
  'ai-overview':    '#CF0A2C',
  'machine-learning':'#1565C0',
  'deep-learning':  '#6A1B9A',
  'frameworks':     '#00695C',
  'mindspore':      '#E65100',
  'atlas':          '#37474F',
  'smart-devices':  '#558B2F',
  'cloud-ei':       '#0277BD',
  'experiment':     '#AD1457',
};
function domainColor(key) { return DOMAIN_COLORS[key] ?? 'var(--color-primary)'; }
