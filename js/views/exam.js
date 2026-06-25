/**
 * views/exam.js — Timed exam simulation.
 *
 * Session state is kept in sessionStorage so a page refresh mid-exam survives.
 * Layout: left sidebar (timer + question navigator) + right main panel (question).
 */

import { sampleExam } from '../quiz-engine.js';
import { mountQuestion } from '../components/question.js';
import { navigate } from '../router.js';
import { DOMAIN_MAP } from '../data.js';

const SESSION_KEY  = 'hcia_exam_session';
const EXAM_SECONDS = 90 * 60; // 90 minutes

// ─── Session helpers ──────────────────────────────────────────────────────────

function saveSession(session) {
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch {}
}

function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function clearSession() {
  try { sessionStorage.removeItem(SESSION_KEY); } catch {}
}

// ─── Main render ──────────────────────────────────────────────────────────────

export function renderExam(el) {
  const existing = loadSession();

  if (existing && !existing.submitted) {
    // Resume in-progress exam
    runExam(el, existing);
  } else {
    renderStart(el);
  }
}

// ─── Start screen ─────────────────────────────────────────────────────────────

function renderStart(el) {
  el.innerHTML = `
    <div class="container">
      <div class="card text-center" style="max-width:560px;margin:0 auto;">
        <div style="font-size:3rem;margin-bottom:var(--space-4);">🎓</div>
        <h1 class="page-title">Mock Exam</h1>
        <p class="page-subtitle" style="margin-bottom:var(--space-6);">
          Simulates the real HCIA-AI exam: <strong>60 questions</strong> across 9 domains,
          <strong>90 minutes</strong>, scored out of 1000. You need <strong>600</strong> to pass.
          All-or-nothing scoring — no partial credit.
        </p>
        <ul style="text-align:left;margin-bottom:var(--space-6);font-size:.9rem;line-height:2;">
          <li>Questions are sampled proportionally by exam domain weight.</li>
          <li>You can navigate between questions freely and flag any for review.</li>
          <li>The exam auto-submits when the timer expires.</li>
          <li>Your result is saved to the Stats page.</li>
        </ul>
        <button id="startBtn" class="btn btn-primary btn--lg btn--full">Start Exam</button>
      </div>
    </div>
  `;

  el.querySelector('#startBtn').addEventListener('click', () => {
    const questions = sampleExam(60);
    const session = {
      questions,
      answers:   new Array(questions.length).fill(null),
      flagged:   [],
      current:   0,
      startTime: Date.now(),
      submitted: false,
    };
    saveSession(session);
    runExam(el, session);
  });
}

// ─── Active exam ──────────────────────────────────────────────────────────────

function runExam(el, session) {
  let { questions, answers, flagged, current, startTime } = session;
  let currentCtrl = null;
  let timerInterval = null;

  // Guard navigation away from active exam
  function beforeNav(e) {
    if (!session.submitted) {
      const confirm = window.confirm('⚠️ You have an exam in progress. Leaving will pause your timer but answers are saved. Continue?');
      if (!confirm) {
        e.preventDefault();
        // Put the hash back
        window.location.hash = '/exam';
      }
    }
  }

  function cleanup() {
    clearInterval(timerInterval);
    window.removeEventListener('hashchange', beforeNav, true);
  }

  function syncSession() {
    session.answers   = answers;
    session.flagged   = flagged;
    session.current   = current;
    session.startTime = startTime;
    saveSession(session);
  }

  function elapsed() { return Math.floor((Date.now() - startTime) / 1000); }
  function remaining() { return Math.max(0, EXAM_SECONDS - elapsed()); }

  function formatTime(secs) {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  // ── Layout ──────────────────────────────────────────────────────────────────
  el.innerHTML = `
    <div class="container--wide">
      <div class="exam-layout">

        <!-- Sidebar -->
        <aside class="exam-sidebar" id="examSidebar">
          <div class="exam-timer" id="examTimer">90:00</div>
          <div class="exam-timer-bar"><div class="exam-timer-fill" id="timerFill" style="width:100%"></div></div>
          <div class="exam-progress-text" id="examProgress">0 / ${questions.length} answered</div>

          <div class="exam-q-grid" id="examQGrid"></div>

          <div class="exam-legend">
            <div class="exam-legend-item"><div class="exam-legend-dot current"></div> Current</div>
            <div class="exam-legend-item"><div class="exam-legend-dot answered"></div> Answered</div>
            <div class="exam-legend-item"><div class="exam-legend-dot flagged"></div> Flagged</div>
          </div>

          <button id="submitBtn" class="btn btn-primary btn--full">Submit Exam</button>
        </aside>

        <!-- Main panel -->
        <div class="exam-main">
          <div class="exam-q-card" id="questionCard"></div>
          <div class="exam-q-nav">
            <span class="exam-q-counter" id="qCounter">Question 1 of ${questions.length}</span>
            <button id="flagBtn" class="btn btn-ghost btn--sm">🚩 Flag for Review</button>
            <button id="prevBtn" class="btn btn-ghost btn--sm">← Prev</button>
            <button id="nextBtn" class="btn btn-primary btn--sm">Next →</button>
          </div>
        </div>

      </div>
    </div>
  `;

  const timerEl    = el.querySelector('#examTimer');
  const timerFill  = el.querySelector('#timerFill');
  const progressEl = el.querySelector('#examProgress');
  const qGrid      = el.querySelector('#examQGrid');
  const qCard      = el.querySelector('#questionCard');
  const qCounter   = el.querySelector('#qCounter');
  const flagBtn    = el.querySelector('#flagBtn');
  const prevBtn    = el.querySelector('#prevBtn');
  const nextBtn    = el.querySelector('#nextBtn');
  const submitBtn  = el.querySelector('#submitBtn');

  // ── Timer ────────────────────────────────────────────────────────────────────
  function updateTimer() {
    const rem = remaining();
    timerEl.textContent = formatTime(rem);
    const pct = (rem / EXAM_SECONDS) * 100;
    timerFill.style.width = `${pct}%`;

    if (rem <= 5 * 60) {
      timerFill.style.background = 'var(--color-danger)';
      timerEl.className = 'exam-timer danger';
    } else if (rem <= 15 * 60) {
      timerFill.style.background = 'var(--color-warning)';
      timerEl.className = 'exam-timer warning';
    }

    if (rem === 0) {
      cleanup();
      doSubmit();
    }
  }

  timerInterval = setInterval(updateTimer, 1000);
  updateTimer();

  // ── Question navigator grid ──────────────────────────────────────────────────
  function buildGrid() {
    qGrid.innerHTML = '';
    questions.forEach((_, i) => {
      const btn = document.createElement('button');
      btn.className = 'exam-q-btn';
      btn.textContent = i + 1;
      if (i === current)        btn.classList.add('current');
      if (answers[i] !== null)  btn.classList.add('answered');
      if (flagged.includes(i))  btn.classList.add('flagged');
      btn.addEventListener('click', () => goTo(i));
      qGrid.appendChild(btn);
    });
  }

  function updateProgress() {
    const answered = answers.filter(a => a !== null).length;
    progressEl.textContent = `${answered} / ${questions.length} answered`;
  }

  // ── Show question ────────────────────────────────────────────────────────────
  function showQuestion(idx) {
    // Save current answer before navigating
    if (currentCtrl) {
      answers[current] = currentCtrl.getAnswer();
      syncSession();
    }

    current = idx;
    const q = questions[idx];

    qCounter.textContent = `Question ${idx + 1} of ${questions.length}`;
    flagBtn.textContent  = flagged.includes(idx) ? '🚩 Unflag' : '🚩 Flag for Review';
    prevBtn.disabled = idx === 0;
    nextBtn.textContent  = idx === questions.length - 1 ? 'Review →' : 'Next →';

    currentCtrl = mountQuestion(qCard, q, {
      readOnly:      false,
      initialAnswer: answers[idx],
    });

    buildGrid();
    updateProgress();

    // Save answer on any interaction
    const observer = new MutationObserver(() => {
      answers[current] = currentCtrl.getAnswer();
      updateProgress();
    });
    observer.observe(qCard, { subtree: true, childList: true, attributes: true, characterData: true });
  }

  function goTo(idx) {
    if (currentCtrl) {
      answers[current] = currentCtrl.getAnswer();
    }
    showQuestion(idx);
  }

  // ── Flag ─────────────────────────────────────────────────────────────────────
  flagBtn.addEventListener('click', () => {
    const fi = flagged.indexOf(current);
    if (fi >= 0) flagged.splice(fi, 1);
    else         flagged.push(current);
    flagBtn.textContent = flagged.includes(current) ? '🚩 Unflag' : '🚩 Flag for Review';
    buildGrid();
    syncSession();
  });

  // ── Navigation ────────────────────────────────────────────────────────────────
  prevBtn.addEventListener('click', () => {
    if (current > 0) goTo(current - 1);
  });

  nextBtn.addEventListener('click', () => {
    if (current < questions.length - 1) {
      goTo(current + 1);
    } else {
      // Last question → show summary before submit
      showReviewPrompt();
    }
  });

  // ── Submit prompt ─────────────────────────────────────────────────────────────
  function showReviewPrompt() {
    if (currentCtrl) answers[current] = currentCtrl.getAnswer();
    const answered  = answers.filter(a => a !== null).length;
    const unanswered = questions.length - answered;
    const msg = unanswered > 0
      ? `You have ${unanswered} unanswered question(s). Submit anyway?`
      : `You've answered all ${questions.length} questions. Submit now?`;
    if (window.confirm(msg)) doSubmit();
  }

  submitBtn.addEventListener('click', showReviewPrompt);

  // ── Submit ────────────────────────────────────────────────────────────────────
  function doSubmit() {
    if (currentCtrl) answers[current] = currentCtrl.getAnswer();
    session.answers   = answers;
    session.submitted = true;
    session.endTime   = Date.now();
    saveSession(session);
    cleanup();
    navigate('/exam/result');
  }

  // Init
  showQuestion(session.current ?? 0);
}
