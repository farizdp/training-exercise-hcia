/**
 * views/study.js — Study notes from Content Material.md.
 * Fetches the outline file, parses headings into a tree, and renders
 * a navigable two-column layout.
 */

export async function renderStudy(el, topicParam) {
  el.innerHTML = `
    <div class="container--wide">
      <div class="loading-state">
        <div class="loading-spinner"></div>
        <p>Loading study notes…</p>
      </div>
    </div>`;

  let markdown = '';
  try {
    const res = await fetch('./Content Material.md');
    if (!res.ok) throw new Error(`${res.status}`);
    markdown = await res.text();
  } catch (err) {
    el.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <div class="empty-state-icon">📄</div>
          <p>Could not load study notes (${err.message}).</p>
        </div>
      </div>`;
    return;
  }

  const topics = parseOutline(markdown);

  // Determine active topic
  let activeIdx = topicParam
    ? topics.findIndex(t => slugify(t.title) === topicParam)
    : 0;
  if (activeIdx < 0) activeIdx = 0;

  function render() {
    el.innerHTML = `
      <div class="container--wide">
        <h1 class="page-title">Study Notes</h1>
        <div class="study-layout">

          <!-- Sidebar nav -->
          <nav class="study-nav" id="studyNav">
            ${topics.map((t, i) => `
              <button class="study-nav-item ${i === activeIdx ? 'active' : ''}"
                      data-idx="${i}">
                ${t.title}
              </button>`).join('')}
          </nav>

          <!-- Content panel -->
          <div class="study-content" id="studyContent"></div>
        </div>
      </div>
    `;

    el.querySelectorAll('.study-nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        activeIdx = parseInt(btn.dataset.idx);
        el.querySelectorAll('.study-nav-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderTopic();
        window.location.hash = `/study/${slugify(topics[activeIdx].title)}`;
      });
    });

    renderTopic();
  }

  function renderTopic() {
    const content = el.querySelector('#studyContent');
    const topic   = topics[activeIdx];
    if (!topic) return;

    let html = `
      <div class="study-incomplete-notice">
        ⚠️ <strong>Note:</strong> This content outline is partial.
        Full study notes are not yet available for all sections.
      </div>`;

    html += `<h1 style="font-size:1.6rem;font-weight:900;margin-bottom:var(--space-6);color:var(--color-accent);">${topic.title}</h1>`;

    for (const section of topic.sections) {
      html += `<div class="study-section">`;
      html += `<h2>${section.title}</h2>`;

      for (const sub of section.subsections) {
        html += `<h3>${sub.title}</h3>`;
        if (sub.items.length > 0) {
          html += '<ul>' + sub.items.map(item => `<li>${escapeHtml(item)}</li>`).join('') + '</ul>';
        }
      }

      html += '</div>';
    }

    if (topic.sections.length === 0) {
      html += `<p style="color:var(--text-muted);font-size:.9rem;">Content outline for this topic is not yet available.</p>`;
    }

    content.innerHTML = html;
  }

  render();
}

// ─── Markdown parser ──────────────────────────────────────────────────────────

function parseOutline(md) {
  const lines   = md.split('\n');
  const topics  = [];
  let curTopic  = null;
  let curSection = null;
  let curSub    = null;

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line) { curSub = null; continue; }

    if (line.startsWith('# ')) {
      curTopic   = { title: line.slice(2).trim(), sections: [] };
      curSection = null;
      curSub     = null;
      topics.push(curTopic);
    } else if (line.startsWith('## ')) {
      curSection = { title: line.slice(3).trim(), subsections: [] };
      curSub     = null;
      curTopic?.sections.push(curSection);
    } else if (line.startsWith('### ')) {
      curSub = { title: line.slice(4).trim(), items: [] };
      curSection?.subsections.push(curSub);
    } else if (line.startsWith('\t- ') || line.startsWith('    - ') || line.startsWith('- ')) {
      const content = line.replace(/^\t-\s+|^\s+-\s+/, '').trim();
      if (curSub) {
        curSub.items.push(content);
      } else if (curSection) {
        // Loose bullet under section — create an implicit subsection
        if (!curSection.subsections.length || curSection.subsections[curSection.subsections.length - 1].title !== '_') {
          curSub = { title: '_', items: [] };
          curSection.subsections.push(curSub);
        }
        curSub.items.push(content);
      }
    } else if (line.startsWith('\t\t- ') || line.startsWith('        - ')) {
      const content = line.replace(/^\t{2}-\s+|\s{8}-\s+/, '').trim();
      curSub?.items.push('  • ' + content);
    }
  }

  return topics;
}

function slugify(str) {
  return str.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
