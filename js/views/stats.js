/**
 * views/stats.js — Progress dashboard.
 * Reads from localStorage: exam history + per-domain practice stats.
 */

import { getDomains } from '../data.js';
import { getExamHistory, getDomainStats, clearDomainStats } from '../store.js';
import { navigate } from '../router.js';

export function renderStats(el) {
  const history  = getExamHistory();
  const domStats = getDomainStats();
  const domains  = getDomains();

  const totalExams  = history.length;
  const passCount   = history.filter(h => h.pass).length;
  const bestScore   = totalExams > 0 ? Math.max(...history.map(h => h.score)) : 0;
  const avgScore    = totalExams > 0 ? Math.round(history.reduce((s, h) => s + h.score, 0) / totalExams) : 0;

  // Aggregate domain stats across both exams and practice
  const combinedStats = {}; // { [dk]: { correct, seen } }
  for (const d of domains) {
    const ps = domStats[d.key];
    const examAgg = history.reduce((acc, h) => {
      const b = h.breakdown?.[d.key];
      if (b) { acc.correct += b.correct; acc.seen += b.total; }
      return acc;
    }, { correct: 0, seen: 0 });

    combinedStats[d.key] = {
      correct: (ps?.correct ?? 0) + examAgg.correct,
      seen:    (ps?.seen    ?? 0) + examAgg.seen,
    };
  }

  el.innerHTML = `
    <div class="container--wide">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:var(--space-3);margin-bottom:var(--space-8);">
        <div>
          <h1 class="page-title" style="margin-bottom:0;">Your Progress</h1>
        </div>
        <div style="display:flex;gap:var(--space-3);">
          <button id="clearStats" class="btn btn-ghost btn--sm">🗑 Clear practice stats</button>
          <a href="#/exam" class="btn btn-primary btn--sm">New Exam →</a>
        </div>
      </div>

      <!-- Summary tiles -->
      <div class="stats-summary">
        <div class="stat-tile">
          <div class="stat-tile-num">${totalExams}</div>
          <div class="stat-tile-label">Exams Taken</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-num" style="color:${passCount > 0 ? 'var(--color-success)' : 'var(--text-muted)'};">${passCount}</div>
          <div class="stat-tile-label">Exams Passed</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-num" style="color:${avgScore >= 600 ? 'var(--color-success)' : avgScore > 0 ? 'var(--color-warning)' : 'var(--text-muted)'};">${avgScore || '—'}</div>
          <div class="stat-tile-label">Avg Score</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-num" style="color:${bestScore >= 600 ? 'var(--color-success)' : bestScore > 0 ? 'var(--color-warning)' : 'var(--text-muted)'};">${bestScore || '—'}</div>
          <div class="stat-tile-label">Best Score</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-num">${totalExams > 0 ? Math.round((passCount / totalExams) * 100) + '%' : '—'}</div>
          <div class="stat-tile-label">Pass Rate</div>
        </div>
      </div>

      <!-- Domain accuracy -->
      <div class="card mb-8">
        <h2 class="section-title">Domain Accuracy (All Attempts)</h2>
        ${domains.map(d => {
          const s = combinedStats[d.key];
          const pct = s.seen > 0 ? Math.round((s.correct / s.seen) * 100) : null;
          return `
            <div class="domain-stat-row">
              <div class="domain-stat-name">${d.title}</div>
              <div class="domain-stat-bar">
                <div class="domain-stat-fill" style="width:${pct ?? 0}%;background:${pct === null ? 'var(--border-color)' : pct >= 60 ? 'var(--color-success)' : 'var(--color-danger)'}"></div>
              </div>
              <div class="domain-stat-pct" style="color:${pct === null ? 'var(--text-muted)' : pct >= 60 ? 'var(--color-success)' : 'var(--color-danger)'};">
                ${pct !== null ? pct + '%' : '—'}
              </div>
            </div>
            ${s.seen > 0 ? `<div style="font-size:.72rem;color:var(--text-muted);margin-bottom:var(--space-3);padding-left:0;">${s.correct}/${s.seen} correct questions</div>` : '<div style="font-size:.72rem;color:var(--text-muted);margin-bottom:var(--space-3);">No attempts yet — <a href="#/practice/${d.key}">practice this domain</a></div>'}
          `;
        }).join('')}
      </div>

      <!-- Weak areas suggestion -->
      ${buildWeakAreas(domains, combinedStats)}

      <!-- Exam history table -->
      <div class="card">
        <h2 class="section-title">Exam History (${totalExams})</h2>
        ${totalExams === 0 ? `
          <div class="empty-state" style="padding:var(--space-8);">
            <div class="empty-state-icon">🎓</div>
            <p>No exams taken yet.</p>
            <a href="#/exam" class="btn btn-primary mt-4">Start your first exam</a>
          </div>` : `
          <div style="overflow-x:auto;">
            <table class="exam-history-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Date</th>
                  <th>Score</th>
                  <th>Result</th>
                  <th>Correct</th>
                </tr>
              </thead>
              <tbody>
                ${history.map((h, i) => `
                  <tr>
                    <td>${i + 1}</td>
                    <td>${new Date(h.date).toLocaleDateString()} ${new Date(h.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                    <td class="${h.pass ? 'score-pass' : 'score-fail'}">${h.score} / 1000</td>
                    <td>${h.pass ? '<span class="badge badge-green">PASS</span>' : '<span class="badge badge-red">FAIL</span>'}</td>
                    <td>${h.correct} / ${h.total} (${Math.round(h.correct/h.total*100)}%)</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>

    </div>
  `;

  el.querySelector('#clearStats')?.addEventListener('click', () => {
    if (window.confirm('Clear all practice domain stats? Exam history will be kept.')) {
      clearDomainStats();
      renderStats(el);
    }
  });
}

function buildWeakAreas(domains, stats) {
  const weak = domains
    .filter(d => stats[d.key]?.seen > 0 && (stats[d.key].correct / stats[d.key].seen) < 0.6)
    .sort((a, b) => (stats[a.key].correct / stats[a.key].seen) - (stats[b.key].correct / stats[b.key].seen))
    .slice(0, 3);

  if (weak.length === 0) return '';

  return `
    <div class="card mb-8" style="border-left:4px solid var(--color-warning);">
      <h2 class="section-title">⚠️ Weak Areas</h2>
      <p style="font-size:.88rem;color:var(--text-secondary);margin-bottom:var(--space-4);">These domains have below 60% accuracy. Focus your practice here:</p>
      <div style="display:flex;flex-direction:column;gap:var(--space-2);">
        ${weak.map(d => {
          const s   = stats[d.key];
          const pct = Math.round((s.correct / s.seen) * 100);
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:var(--space-3);">
              <div>
                <strong style="font-size:.9rem;">${d.title}</strong>
                <span style="font-size:.8rem;color:var(--color-danger);margin-left:var(--space-2);">${pct}% accuracy</span>
              </div>
              <a href="#/practice/${d.key}" class="btn btn-secondary btn--sm">Practice →</a>
            </div>`;
        }).join('')}
      </div>
    </div>`;
}
