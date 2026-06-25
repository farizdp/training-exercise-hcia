/**
 * question.js — Universal question-rendering component.
 *
 * Supports all 6 HCIA-AI question types:
 *   single_answer, multiple_answer, true_false,
 *   short_answer, drag_and_drop_ordering, drag_and_drop_matching
 *
 * Usage:
 *   const ctrl = mountQuestion(containerEl, question, {
 *     readOnly: false,          // disable interaction
 *     showAnswer: false,        // reveal correct answer
 *     initialAnswer: null,      // pre-populate an answer
 *   });
 *   ctrl.getAnswer()            // returns current answer value
 *   ctrl.showFeedback(correct)  // visually mark correct / incorrect
 *   ctrl.revealAnswer()         // show the correct answer
 */

import { shuffle } from '../quiz-engine.js';

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Renders a question into `el` and returns a controller.
 *
 * @param {HTMLElement} el
 * @param {Object}      question
 * @param {Object}      [opts]
 * @param {boolean}     [opts.readOnly=false]
 * @param {boolean}     [opts.showAnswer=false]
 * @param {*}           [opts.initialAnswer=null]
 * @returns {{ getAnswer: Function, showFeedback: Function, revealAnswer: Function }}
 */
export function mountQuestion(el, question, opts = {}) {
  const { readOnly = false, showAnswer = false, initialAnswer = null } = opts;

  el.innerHTML = '';

  // Question header
  const header = document.createElement('div');
  header.className = 'q-header';

  const typeBadge = document.createElement('span');
  typeBadge.className = 'q-type-badge';
  typeBadge.textContent = formatType(question.type);
  header.appendChild(typeBadge);

  const domainBadge = document.createElement('span');
  domainBadge.className = 'q-domain-badge';
  domainBadge.textContent = question.domain;
  header.appendChild(domainBadge);

  el.appendChild(header);

  // Question text
  const prompt = document.createElement('p');
  prompt.className = 'q-prompt';
  prompt.textContent = question.question;
  el.appendChild(prompt);

  // Render input area + return controller
  let ctrl;
  switch (question.type) {
    case 'single_answer':
    case 'true_false':
      ctrl = renderSingleChoice(el, question, readOnly, initialAnswer);
      break;
    case 'multiple_answer':
      ctrl = renderMultiChoice(el, question, readOnly, initialAnswer);
      break;
    case 'short_answer':
      ctrl = renderShortAnswer(el, question, readOnly, initialAnswer);
      break;
    case 'drag_and_drop_ordering':
      ctrl = renderOrdering(el, question, readOnly, initialAnswer);
      break;
    case 'drag_and_drop_matching':
      ctrl = renderMatching(el, question, readOnly, initialAnswer);
      break;
    default:
      el.insertAdjacentHTML('beforeend', `<p class="q-error">Unknown type: ${question.type}</p>`);
      ctrl = { getAnswer: () => null, showFeedback: () => {}, revealAnswer: () => {} };
  }

  // Explanation area (hidden until showAnswer or showFeedback)
  const expl = document.createElement('div');
  expl.className = 'q-explanation hidden';
  expl.innerHTML = `<strong>Explanation:</strong> ${question.explanation}`;
  el.appendChild(expl);

  const wrappedCtrl = {
    getAnswer: ctrl.getAnswer,
    showFeedback(isCorrect) {
      el.classList.toggle('q--correct',   isCorrect);
      el.classList.toggle('q--incorrect', !isCorrect);
      expl.classList.remove('hidden');
      ctrl.showFeedback?.(isCorrect);
    },
    revealAnswer() {
      ctrl.revealAnswer?.();
      expl.classList.remove('hidden');
    },
  };

  if (showAnswer) wrappedCtrl.revealAnswer();

  return wrappedCtrl;
}

// ─── Type formatters ──────────────────────────────────────────────────────────

function formatType(type) {
  return {
    single_answer:           'Single Answer',
    multiple_answer:         'Multiple Answer',
    true_false:              'True / False',
    short_answer:            'Fill in the Blank',
    drag_and_drop_ordering:  'Drag & Drop — Order',
    drag_and_drop_matching:  'Drag & Drop — Match',
  }[type] ?? type;
}

// ─── Single / True-False ──────────────────────────────────────────────────────

function renderSingleChoice(el, question, readOnly, initialAnswer) {
  const options = question.options; // { A: "...", B: "...", ... }
  const keys    = Object.keys(options);

  const fieldset = document.createElement('fieldset');
  fieldset.className = 'q-options q-options--radio';

  let selected = initialAnswer ?? null;
  const radios = {};

  for (const k of keys) {
    const label = document.createElement('label');
    label.className = 'q-option';
    if (selected === k) label.classList.add('selected');

    const input = document.createElement('input');
    input.type    = 'radio';
    input.name    = `q_${question.id}`;
    input.value   = k;
    input.checked = selected === k;
    if (readOnly) input.disabled = true;

    input.addEventListener('change', () => {
      selected = k;
      fieldset.querySelectorAll('.q-option').forEach(l => l.classList.remove('selected'));
      label.classList.add('selected');
    });

    const keyBadge = document.createElement('span');
    keyBadge.className = 'q-option-key';
    keyBadge.textContent = k + '.';

    const text = document.createElement('span');
    text.textContent = options[k];

    label.append(input, keyBadge, text);
    fieldset.appendChild(label);
    radios[k] = { label };
  }

  el.appendChild(fieldset);

  return {
    getAnswer: () => selected,
    showFeedback(isCorrect) {
      const correct = question.correct_answer;
      for (const [k, { label }] of Object.entries(radios)) {
        if (k === correct) label.classList.add('q-option--correct');
        else if (k === selected && !isCorrect) label.classList.add('q-option--wrong');
      }
    },
    revealAnswer() {
      radios[question.correct_answer]?.label.classList.add('q-option--correct');
    },
  };
}

// ─── Multiple Answer ──────────────────────────────────────────────────────────

function renderMultiChoice(el, question, readOnly, initialAnswer) {
  const options  = question.options;
  const keys     = Object.keys(options);
  const initSet  = new Set(Array.isArray(initialAnswer) ? initialAnswer : []);

  const hint = document.createElement('p');
  hint.className = 'q-hint';
  hint.textContent = 'Select ALL correct answers. Partial credit is not awarded.';
  el.appendChild(hint);

  const fieldset = document.createElement('fieldset');
  fieldset.className = 'q-options q-options--checkbox';

  const checks = {};
  const selected = new Set(initSet);

  for (const k of keys) {
    const label = document.createElement('label');
    label.className = 'q-option';
    if (initSet.has(k)) label.classList.add('selected');

    const input = document.createElement('input');
    input.type    = 'checkbox';
    input.value   = k;
    input.checked = initSet.has(k);
    if (readOnly) input.disabled = true;

    input.addEventListener('change', () => {
      if (input.checked) {
        selected.add(k);
        label.classList.add('selected');
      } else {
        selected.delete(k);
        label.classList.remove('selected');
      }
    });

    const keyBadge = document.createElement('span');
    keyBadge.className = 'q-option-key';
    keyBadge.textContent = k + '.';

    const text = document.createElement('span');
    text.textContent = options[k];

    label.append(input, keyBadge, text);
    fieldset.appendChild(label);
    checks[k] = { label };
  }

  el.appendChild(fieldset);

  return {
    getAnswer: () => [...selected],
    showFeedback() {
      const correct = new Set(question.correct_answer);
      for (const [k, { label }] of Object.entries(checks)) {
        const inCorrect  = correct.has(k);
        const inSelected = selected.has(k);
        if (inCorrect)                         label.classList.add('q-option--correct');
        if (inSelected && !inCorrect)          label.classList.add('q-option--wrong');
      }
    },
    revealAnswer() {
      for (const k of question.correct_answer) {
        checks[k]?.label.classList.add('q-option--correct');
      }
    },
  };
}

// ─── Short Answer ─────────────────────────────────────────────────────────────

function renderShortAnswer(el, question, readOnly, initialAnswer) {
  const count = question.correct_answer.length;
  const init  = Array.isArray(initialAnswer) ? initialAnswer : [];

  const wrap = document.createElement('div');
  wrap.className = 'q-short-answer';

  if (count > 1) {
    const hint = document.createElement('p');
    hint.className = 'q-hint';
    hint.textContent = `Enter ${count} answers (order does not matter).`;
    wrap.appendChild(hint);
  }

  const inputs = [];
  for (let i = 0; i < count; i++) {
    const row = document.createElement('div');
    row.className = 'q-sa-row';

    if (count > 1) {
      const num = document.createElement('span');
      num.className = 'q-sa-num';
      num.textContent = `${i + 1}.`;
      row.appendChild(num);
    }

    const input = document.createElement('input');
    input.type        = 'text';
    input.className   = 'q-sa-input';
    input.placeholder = count === 1 ? 'Type your answer…' : `Answer ${i + 1}…`;
    input.value       = init[i] ?? '';
    if (readOnly) input.disabled = true;

    row.appendChild(input);
    wrap.appendChild(row);
    inputs.push(input);
  }

  el.appendChild(wrap);

  return {
    getAnswer: () => inputs.map(inp => inp.value),
    showFeedback() {
      // Reveal correct answers in placeholder
      inputs.forEach((inp, i) => {
        const expected = question.correct_answer[i] ?? '';
        inp.dataset.correct = expected;
        inp.classList.add(
          inp.value.trim().toLowerCase().includes(expected.toLowerCase()) ? 'sa--correct' : 'sa--wrong'
        );
      });
    },
    revealAnswer() {
      inputs.forEach((inp, i) => {
        inp.setAttribute('placeholder', question.correct_answer[i] ?? '');
        inp.classList.add('sa--reveal');
      });
    },
  };
}

// ─── Drag & Drop — Ordering ───────────────────────────────────────────────────

function renderOrdering(el, question, readOnly, initialAnswer) {
  const keys    = Object.keys(question.items);
  let   order   = Array.isArray(initialAnswer) ? [...initialAnswer] : shuffle(keys);

  const wrap = document.createElement('div');
  wrap.className = 'q-ordering';

  if (!readOnly) {
    const hint = document.createElement('p');
    hint.className = 'q-hint';
    hint.textContent = 'Drag items to arrange them in the correct order, or use ▲▼ buttons.';
    wrap.appendChild(hint);
  }

  const list = document.createElement('div');
  list.className = 'dnd-list';
  wrap.appendChild(list);
  el.appendChild(wrap);

  let dragSrcIdx = null;

  function renderList() {
    list.innerHTML = '';
    order.forEach((k, idx) => {
      const item = document.createElement('div');
      item.className = 'dnd-item';
      item.dataset.key = k;
      item.dataset.idx = idx;
      if (!readOnly) item.setAttribute('draggable', 'true');

      const grip = document.createElement('span');
      grip.className = 'dnd-grip';
      grip.textContent = '⠿';

      const badge = document.createElement('span');
      badge.className = 'dnd-badge';
      badge.textContent = String.fromCharCode(65 + idx); // A, B, C…

      const text = document.createElement('span');
      text.className = 'dnd-text';
      text.textContent = question.items[k];

      item.append(grip, badge, text);

      if (!readOnly) {
        // Drag events
        item.addEventListener('dragstart', e => {
          dragSrcIdx = idx;
          item.classList.add('dnd-dragging');
          e.dataTransfer.effectAllowed = 'move';
        });
        item.addEventListener('dragend', () => {
          item.classList.remove('dnd-dragging');
          list.querySelectorAll('.dnd-over').forEach(el => el.classList.remove('dnd-over'));
        });
        item.addEventListener('dragover', e => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          item.classList.add('dnd-over');
        });
        item.addEventListener('dragleave', () => item.classList.remove('dnd-over'));
        item.addEventListener('drop', e => {
          e.preventDefault();
          item.classList.remove('dnd-over');
          if (dragSrcIdx !== null && dragSrcIdx !== idx) {
            const moved = order.splice(dragSrcIdx, 1)[0];
            order.splice(idx, 0, moved);
            renderList();
          }
        });

        // Arrow buttons
        const arrows = document.createElement('span');
        arrows.className = 'dnd-arrows';

        if (idx > 0) {
          const up = document.createElement('button');
          up.type = 'button';
          up.className = 'dnd-arrow';
          up.textContent = '▲';
          up.title = 'Move up';
          up.addEventListener('click', () => {
            [order[idx - 1], order[idx]] = [order[idx], order[idx - 1]];
            renderList();
          });
          arrows.appendChild(up);
        }
        if (idx < order.length - 1) {
          const dn = document.createElement('button');
          dn.type = 'button';
          dn.className = 'dnd-arrow';
          dn.textContent = '▼';
          dn.title = 'Move down';
          dn.addEventListener('click', () => {
            [order[idx], order[idx + 1]] = [order[idx + 1], order[idx]];
            renderList();
          });
          arrows.appendChild(dn);
        }
        item.appendChild(arrows);
      }

      list.appendChild(item);
    });
  }

  renderList();

  return {
    getAnswer: () => [...order],
    showFeedback() {
      const correct = question.correct_answer;
      list.querySelectorAll('.dnd-item').forEach((item, i) => {
        item.classList.add(item.dataset.key === correct[i] ? 'dnd--correct' : 'dnd--wrong');
      });
      // Show correct order label
      const corrWrap = document.createElement('div');
      corrWrap.className = 'dnd-correct-order';
      corrWrap.innerHTML = '<strong>Correct order:</strong> ' +
        correct.map((k, i) => `<span class="dnd-badge dnd-badge--correct">${String.fromCharCode(65+i)}</span> ${question.items[k]}`).join(' → ');
      wrap.appendChild(corrWrap);
    },
    revealAnswer() {
      order = [...question.correct_answer];
      renderList();
      list.querySelectorAll('.dnd-item').forEach(item => item.classList.add('dnd--correct'));
    },
  };
}

// ─── Drag & Drop — Matching ───────────────────────────────────────────────────

function renderMatching(el, question, readOnly, initialAnswer) {
  const itemKeys   = Object.keys(question.items);
  const targetKeys = Object.keys(question.targets);

  // currentMapping: { [itemKey]: targetKey | null }
  const initMapping = (typeof initialAnswer === 'object' && !Array.isArray(initialAnswer) && initialAnswer)
    ? { ...initialAnswer }
    : {};
  const mapping = { ...initMapping };

  const wrap = document.createElement('div');
  wrap.className = 'q-matching';

  if (!readOnly) {
    const hint = document.createElement('p');
    hint.className = 'q-hint';
    hint.textContent = 'Click an item, then click a target to match them. Or drag and drop.';
    wrap.appendChild(hint);
  }

  const grid = document.createElement('div');
  grid.className = 'dnd-match-grid';
  wrap.appendChild(grid);
  el.appendChild(wrap);

  let activeItemKey = null; // for click-to-place

  function renderGrid() {
    grid.innerHTML = '';

    // Left column: items (chips)
    const leftCol = document.createElement('div');
    leftCol.className = 'dnd-match-col dnd-match-items';
    const leftLabel = document.createElement('div');
    leftLabel.className = 'dnd-col-label';
    leftLabel.textContent = 'Items';
    leftCol.appendChild(leftLabel);

    for (const ik of itemKeys) {
      const chip = document.createElement('div');
      chip.className = 'dnd-chip';
      chip.dataset.item = ik;
      chip.textContent = `${ik}. ${question.items[ik]}`;

      // Dim if already placed
      const placed = Object.values(mapping).includes(undefined) ? false : mapping[ik] !== undefined;
      // Actually check if this item key has been assigned
      if (mapping[ik]) chip.classList.add('dnd-chip--placed');
      if (activeItemKey === ik) chip.classList.add('dnd-chip--active');

      if (!readOnly) {
        chip.setAttribute('draggable', 'true');

        chip.addEventListener('click', () => {
          activeItemKey = activeItemKey === ik ? null : ik;
          renderGrid();
        });

        chip.addEventListener('dragstart', e => {
          activeItemKey = ik;
          e.dataTransfer.setData('text/plain', ik);
          e.dataTransfer.effectAllowed = 'move';
        });
      }

      leftCol.appendChild(chip);
    }
    grid.appendChild(leftCol);

    // Right column: target slots
    const rightCol = document.createElement('div');
    rightCol.className = 'dnd-match-col dnd-match-targets';
    const rightLabel = document.createElement('div');
    rightLabel.className = 'dnd-col-label';
    rightLabel.textContent = 'Targets';
    rightCol.appendChild(rightLabel);

    for (const tk of targetKeys) {
      const slot = document.createElement('div');
      slot.className = 'dnd-slot';
      slot.dataset.target = tk;

      const slotLabel = document.createElement('div');
      slotLabel.className = 'dnd-slot-label';
      slotLabel.textContent = `${tk}. ${question.targets[tk]}`;
      slot.appendChild(slotLabel);

      // Show placed item if any
      const assignedItem = Object.keys(mapping).find(ik => mapping[ik] === tk);
      if (assignedItem) {
        const placed = document.createElement('div');
        placed.className = 'dnd-slot-placed';
        placed.textContent = `${assignedItem}. ${question.items[assignedItem]}`;

        if (!readOnly) {
          const removeBtn = document.createElement('button');
          removeBtn.type = 'button';
          removeBtn.className = 'dnd-slot-remove';
          removeBtn.textContent = '×';
          removeBtn.title = 'Remove';
          removeBtn.addEventListener('click', e => {
            e.stopPropagation();
            delete mapping[assignedItem];
            renderGrid();
          });
          placed.appendChild(removeBtn);
        }
        slot.appendChild(placed);
      } else {
        const empty = document.createElement('div');
        empty.className = 'dnd-slot-empty';
        empty.textContent = 'Drop here';
        slot.appendChild(empty);
      }

      if (!readOnly) {
        slot.addEventListener('click', () => {
          if (activeItemKey) {
            // Remove any previous assignment of this item
            delete mapping[activeItemKey];
            // Remove any existing assignment to this target
            const prev = Object.keys(mapping).find(ik => mapping[ik] === tk);
            if (prev) delete mapping[prev];
            mapping[activeItemKey] = tk;
            activeItemKey = null;
            renderGrid();
          }
        });

        slot.addEventListener('dragover', e => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          slot.classList.add('dnd-slot--over');
        });
        slot.addEventListener('dragleave', () => slot.classList.remove('dnd-slot--over'));
        slot.addEventListener('drop', e => {
          e.preventDefault();
          slot.classList.remove('dnd-slot--over');
          const ik = e.dataTransfer.getData('text/plain') || activeItemKey;
          if (ik) {
            delete mapping[ik];
            const prev = Object.keys(mapping).find(k => mapping[k] === tk);
            if (prev) delete mapping[prev];
            mapping[ik] = tk;
            activeItemKey = null;
            renderGrid();
          }
        });
      }

      rightCol.appendChild(slot);
    }
    grid.appendChild(rightCol);
  }

  renderGrid();

  return {
    getAnswer: () => ({ ...mapping }),
    showFeedback() {
      const correct = question.correct_answer;
      grid.querySelectorAll('.dnd-slot').forEach(slot => {
        const tk = slot.dataset.target;
        const assignedItem = Object.keys(mapping).find(ik => mapping[ik] === tk);
        const expected = Object.keys(correct).find(ik => correct[ik] === tk);
        if (assignedItem && assignedItem === expected) {
          slot.classList.add('dnd--correct');
        } else if (assignedItem) {
          slot.classList.add('dnd--wrong');
        }
      });
      // Show correct answer overlay
      const corrWrap = document.createElement('div');
      corrWrap.className = 'dnd-correct-order';
      corrWrap.innerHTML = '<strong>Correct matches:</strong><br>' +
        Object.entries(correct).map(([ik, tk]) =>
          `<em>${ik}. ${question.items[ik]}</em> → <em>${tk}. ${question.targets[tk]}</em>`
        ).join('<br>');
      wrap.appendChild(corrWrap);
    },
    revealAnswer() {
      const correct = question.correct_answer;
      for (const [ik, tk] of Object.entries(correct)) mapping[ik] = tk;
      renderGrid();
      grid.querySelectorAll('.dnd-slot').forEach(slot => slot.classList.add('dnd--correct'));
    },
  };
}
