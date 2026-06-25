/**
 * views/flashcards.js — Flashcard drill mode.
 * Click / tap to flip between question (front) and answer + explanation (back).
 * Mark cards as known (persisted in localStorage).
 */

import { getQuestions, getDomains, DOMAIN_MAP }  from '../data.js';
import { getKnownCards, saveKnownCards } from '../store.js';
import { shuffle } from '../quiz-engine.js';

export function renderFlashcards(el) {
  const allQ   = getQuestions();
  const domains = getDomains();
  let knownSet = getKnownCards();

  // Filter & deck state
  let domainFilter = '';
  let hideKnown    = false;
  let deck         = [];
  let currentIdx   = 0;
  let isFlipped    = false;

  function buildDeck() {
    let pool = allQ;
    if (domainFilter) pool = pool.filter(q => DOMAIN_MAP[q.domain] === domainFilter);
    if (hideKnown)    pool = pool.filter(q => !knownSet.has(q.id));
    deck = shuffle(pool);
    currentIdx = 0;
    isFlipped  = false;
  }

  function formatAnswer(q) {
    switch (q.type) {
      case 'single_answer':
      case 'true_false':
        return `<strong>${q.correct_answer}.</strong> ${q.options?.[q.correct_answer] ?? q.correct_answer}`;
      case 'multiple_answer':
        return q.correct_answer.map(k => `<strong>${k}.</strong> ${q.options?.[k] ?? k}`).join('<br>');
      case 'short_answer':
        return q.correct_answer.join(', ');
      case 'drag_and_drop_ordering':
        return q.correct_answer
          .map((k, i) => `${i+1}. ${q.items?.[k] ?? k}`).join('<br>');
      case 'drag_and_drop_matching':
        return Object.entries(q.correct_answer)
          .map(([ik, tk]) => `<em>${q.items?.[ik] ?? ik}</em> → <em>${q.targets?.[tk] ?? tk}</em>`).join('<br>');
      default:
        return JSON.stringify(q.correct_answer);
    }
  }

  function renderShell() {
    el.innerHTML = `
      <div class="container">
        <h1 class="page-title">Flashcards</h1>

        <!-- Controls row -->
        <div class="flashcard-controls">
          <select id="fcDomainFilter" class="review-filter-select">
            <option value="">All Domains</option>
            ${domains.map(d => `<option value="${d.key}">${d.title}</option>`).join('')}
          </select>
          <label style="display:flex;align-items:center;gap:var(--space-2);font-size:.88rem;cursor:pointer;">
            <input type="checkbox" id="fcHideKnown"> Hide known
          </label>
          <button id="fcShuffle" class="btn btn-ghost btn--sm">🔀 Shuffle</button>
          <span class="flashcard-counter" id="fcCounter"></span>
        </div>

        <!-- Progress bar -->
        <div class="fc-progress">
          <div class="fc-progress-bar"><div class="fc-progress-fill" id="fcProgressFill" style="width:0%"></div></div>
          <div class="fc-progress-text" id="fcProgressText"></div>
        </div>

        <!-- Card scene -->
        <div class="flashcard-scene" id="fcScene">
          <div class="flashcard" id="fcCard">
            <div class="flashcard-face flashcard-front" id="fcFront">
              <span class="flashcard-side-label">Question</span>
              <p class="flashcard-q" id="fcQuestion"></p>
            </div>
            <div class="flashcard-face flashcard-back" id="fcBack">
              <span class="flashcard-side-label">Answer</span>
              <div class="flashcard-a" id="fcAnswer"></div>
              <div style="margin-top:var(--space-4);font-size:.8rem;color:var(--text-secondary);text-align:center;" id="fcExplanation"></div>
            </div>
          </div>
        </div>

        <p class="flashcard-hint" id="fcFlipHint">Click the card to reveal the answer</p>

        <!-- Action buttons -->
        <div class="flashcard-actions">
          <button id="fcPrev" class="btn btn-ghost">← Prev</button>
          <button id="fcMarkKnown" class="btn btn-success">✓ Know it</button>
          <button id="fcMarkUnknown" class="btn btn-ghost">✗ Still learning</button>
          <button id="fcNext" class="btn btn-primary">Next →</button>
        </div>

        <!-- Empty state -->
        <div id="fcEmpty" class="empty-state" style="display:none;">
          <div class="empty-state-icon">🎉</div>
          <p id="fcEmptyMsg">All cards marked as known!</p>
          <button id="fcReset" class="btn btn-primary mt-4">Reset deck</button>
        </div>
      </div>
    `;

    // Wire events
    el.querySelector('#fcDomainFilter').addEventListener('change', e => {
      domainFilter = e.target.value;
      buildDeck();
      renderCard();
    });

    el.querySelector('#fcHideKnown').addEventListener('change', e => {
      hideKnown = e.target.checked;
      buildDeck();
      renderCard();
    });

    el.querySelector('#fcShuffle').addEventListener('click', () => {
      buildDeck();
      renderCard();
    });

    el.querySelector('#fcCard').addEventListener('click', flipCard);
    el.querySelector('#fcNext').addEventListener('click', nextCard);
    el.querySelector('#fcPrev').addEventListener('click', prevCard);
    el.querySelector('#fcMarkKnown').addEventListener('click', markKnown);
    el.querySelector('#fcMarkUnknown').addEventListener('click', markUnknown);

    // Build initial deck and show
    buildDeck();
    renderCard();
  }

  function renderCard() {
    const scene    = el.querySelector('#fcScene');
    const empty    = el.querySelector('#fcEmpty');
    const emptyMsg = el.querySelector('#fcEmptyMsg');
    const counter  = el.querySelector('#fcCounter');
    const fill     = el.querySelector('#fcProgressFill');
    const progText = el.querySelector('#fcProgressText');
    const hint     = el.querySelector('#fcFlipHint');
    const resetBtn = el.querySelector('#fcReset');

    if (deck.length === 0) {
      scene.style.display  = 'none';
      hint.style.display   = 'none';
      empty.style.display  = '';
      counter.textContent  = '0 cards';

      if (resetBtn) {
        resetBtn.onclick = () => {
          hideKnown = false;
          el.querySelector('#fcHideKnown').checked = false;
          buildDeck();
          scene.style.display = '';
          hint.style.display  = '';
          empty.style.display = 'none';
          renderCard();
        };
      }
      return;
    }

    scene.style.display  = '';
    hint.style.display   = '';
    empty.style.display  = 'none';

    const q     = deck[currentIdx];
    const known = knownSet.has(q.id);
    const total = deck.length;
    const done  = deck.filter(c => knownSet.has(c.id)).length;

    counter.textContent  = `Card ${currentIdx + 1} of ${total}`;
    fill.style.width     = `${total > 0 ? Math.round(done / total * 100) : 0}%`;
    progText.textContent = `${done} / ${total} known`;

    // Flip to front
    isFlipped = false;
    el.querySelector('#fcCard').classList.remove('flipped');

    el.querySelector('#fcQuestion').textContent = q.question;
    el.querySelector('#fcAnswer').innerHTML     = formatAnswer(q);
    el.querySelector('#fcExplanation').textContent = q.explanation ?? '';

    // Update mark buttons
    el.querySelector('#fcMarkKnown').textContent   = known ? '✓ Known (unmark)' : '✓ Know it';
    el.querySelector('#fcMarkKnown').className      = known ? 'btn btn-ghost'    : 'btn btn-success';

    // Prev/Next enabled state
    el.querySelector('#fcPrev').disabled = currentIdx === 0;
    el.querySelector('#fcNext').disabled = currentIdx === deck.length - 1;
  }

  function flipCard() {
    isFlipped = !isFlipped;
    el.querySelector('#fcCard').classList.toggle('flipped', isFlipped);
    el.querySelector('#fcFlipHint').textContent = isFlipped
      ? 'Click the card to see the question again'
      : 'Click the card to reveal the answer';
  }

  function nextCard() {
    if (currentIdx < deck.length - 1) {
      currentIdx++;
      renderCard();
    }
  }

  function prevCard() {
    if (currentIdx > 0) {
      currentIdx--;
      renderCard();
    }
  }

  function markKnown() {
    const q = deck[currentIdx];
    if (knownSet.has(q.id)) {
      knownSet.delete(q.id);
    } else {
      knownSet.add(q.id);
    }
    saveKnownCards(knownSet);
    renderCard();
  }

  function markUnknown() {
    const q = deck[currentIdx];
    if (knownSet.has(q.id)) {
      knownSet.delete(q.id);
      saveKnownCards(knownSet);
    }
    nextCard();
  }

  renderShell();
}
