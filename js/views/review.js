/**
 * views/review.js — Browse all questions with filters.
 * Shows questions in "read-only + showAnswer" mode with explanations visible.
 */

import { getQuestions, getDomains, DOMAIN_MAP } from '../data.js';
import { mountQuestion } from '../components/question.js';

const TYPE_LABELS = {
  single_answer:          'Single Answer',
  multiple_answer:        'Multiple Answer',
  true_false:             'True / False',
  short_answer:           'Fill in the Blank',
  drag_and_drop_ordering: 'Drag & Drop (Order)',
  drag_and_drop_matching: 'Drag & Drop (Match)',
};

export function renderReview(el) {
  const allQ    = getQuestions();
  const domains = getDomains();

  el.innerHTML = `
    <div class="container--wide">
      <h1 class="page-title">Question Review</h1>
      <p class="page-subtitle">Browse all ${allQ.length} questions with correct answers and explanations.</p>

      <!-- Filters -->
      <div class="review-filters">
        <select class="review-filter-select" id="domainFilter">
          <option value="">All Domains</option>
          ${domains.map(d => `<option value="${d.key}">${d.title}</option>`).join('')}
        </select>
        <select class="review-filter-select" id="typeFilter">
          <option value="">All Types</option>
          ${Object.entries(TYPE_LABELS).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}
        </select>
        <span class="review-count" id="reviewCount">${allQ.length} questions</span>
      </div>

      <!-- Question list -->
      <div class="review-list" id="reviewList"></div>
    </div>
  `;

  const domainFilter  = el.querySelector('#domainFilter');
  const typeFilter    = el.querySelector('#typeFilter');
  const reviewCount   = el.querySelector('#reviewCount');
  const reviewList    = el.querySelector('#reviewList');

  function applyFilters() {
    const domKey  = domainFilter.value;
    const typeKey = typeFilter.value;

    const filtered = allQ.filter(q => {
      const qDomain = DOMAIN_MAP[q.domain];
      if (domKey  && qDomain !== domKey)  return false;
      if (typeKey && q.type !== typeKey)  return false;
      return true;
    });

    reviewCount.textContent = `${filtered.length} question${filtered.length !== 1 ? 's' : ''}`;
    renderList(filtered);
  }

  function renderList(questions) {
    reviewList.innerHTML = '';

    if (questions.length === 0) {
      reviewList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🔍</div>
          <p>No questions match these filters.</p>
        </div>`;
      return;
    }

    questions.forEach((q, i) => {
      const item = document.createElement('div');
      item.className = 'review-item';

      const header = document.createElement('div');
      header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:var(--space-3);font-size:.8rem;color:var(--text-muted);font-weight:600;';
      header.innerHTML = `<span>Q${allQ.indexOf(q) + 1}</span>`;
      item.appendChild(header);

      mountQuestion(item, q, { readOnly: true, showAnswer: true });
      reviewList.appendChild(item);
    });
  }

  domainFilter.addEventListener('change', applyFilters);
  typeFilter.addEventListener('change',   applyFilters);

  applyFilters();
}
