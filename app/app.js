/* =========================================================
   APP ENGINE: State, Navigation, Pomodoro, Quiz & Exam Sim,
   3-Day Plan, Mistake Bank, Flashcards, Theory, Practice
   ========================================================= */

(function () {
  const DATA = window.LOGIC_DATA;
  const SYM = window.LOGIC_SYM;
  const ico = (name, size) => SYM ? SYM.icon(name, size) : '';
  const STORAGE_KEY = 'logic_bstu_prep_v1';

  // Persistent Progress State
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignore */ }
    return {
      theme: 'light',
      planDone: {},          // taskId -> true
      answeredCorrect: {},   // questionId -> true
      mistakes: {},          // questionId -> count
      bookmarks: {},         // questionId -> true
      packBest: {},          // packId -> { score, total, pct }
      cardStatus: {},        // cardId (1..28) -> 'hard' | 'review' | 'mastered'
      history: []            // recent quiz attempts
    };
  }

  let progress = loadProgress();
  function saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch (e) { /* ignore */ }
    updateSidebarBadges();
  }

  // Runtime UI State
  const ui = {
    view: 'dashboard',
    quiz: null, // active quiz session
    sourceFilter: 'all', // 'all' | 'official' | 'ai'
    theoryTab: 'lectures',
    theoryOpen: { 1: true },
    theorySearch: '',
    cardsFilter: 'all',
    cardIdx: 0,
    cardFlipped: false,
    practiceTab: 'tasks',
    practiceSearch: '',
    revealedSolutions: {},
    syncMode: 'merge', // 'merge' | 'replace'
    syncError: ''
  };

  // Pomodoro state
  const pomo = {
    isWork: true,
    seconds: 25 * 60,
    running: false,
    timerId: null
  };

  // Helpers
  function toast(msg) {
    const c = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }

  function calcBelarusGrade(pct) {
    if (pct >= 96) return 10;
    if (pct >= 88) return 9;
    if (pct >= 80) return 8;
    if (pct >= 72) return 7;
    if (pct >= 64) return 6;
    if (pct >= 56) return 5;
    if (pct >= 48) return 4;
    if (pct >= 35) return 3;
    if (pct >= 20) return 2;
    return 1;
  }

  function calcStats() {
    const allPlanTasks = DATA.THREE_DAY_PLAN.reduce((acc, d) => acc + d.tasks.length, 0);
    const planDoneCount = Object.values(progress.planDone).filter(Boolean).length;
    const planPct = Math.round((planDoneCount / allPlanTasks) * 100);

    const uniqueCorrect = Object.keys(progress.answeredCorrect).length;
    const testPct = Math.min(100, Math.round((uniqueCorrect / 120) * 100));

    const cardsMastered = Object.values(progress.cardStatus).filter(v => v === 'mastered').length;
    const cardsPct = Math.round((cardsMastered / DATA.EXAM_CARDS.length) * 100);

    const mistakeCount = Object.keys(progress.mistakes).length;
    const readiness = Math.round(planPct * 0.35 + testPct * 0.4 + cardsPct * 0.25);

    return {
      allPlanTasks, planDoneCount, planPct,
      uniqueCorrect, totalQuestions: DATA.ALL_QUESTIONS.length, testPct,
      cardsMastered, totalCards: DATA.EXAM_CARDS.length, cardsPct,
      mistakeCount, readiness,
      projectedGrade: readiness === 0 ? 0 : calcBelarusGrade(readiness)
    };
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeTerm(str) {
    return String(str == null ? '' : str)
      .trim()
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[.,!?;:«»"()\-–—]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizeFormula(str) {
    let s = String(str == null ? '' : str)
      .replace(/\s+v\s+/gi, '∨')
      .replace(/<=>|<->|≡/g, '↔')
      .replace(/=>|->/g, '→')
      .replace(/&&|&|\^|\*/g, '∧')
      .replace(/∨̲/g, '#')
      .replace(/\|\||\|/g, '∨')
      .replace(/!|~|-|−/g, '¬')
      .replace(/\s+/g, '');

    // Map single-letter variables in order of appearance to p, q, r, s, t
    const varOrder = ['p', 'q', 'r', 's', 't', 'u'];
    const map = {};
    let nextIdx = 0;
    let out = '';
    for (const ch of s) {
      if (/[a-zA-Zа-яА-ЯёЁ]/.test(ch)) {
        const key = ch.toLowerCase();
        if (!map[key]) map[key] = varOrder[nextIdx++] || key;
        out += map[key];
      } else {
        out += ch;
      }
    }

    // Strip redundant outer parentheses wrapping the entire formula
    while (out.startsWith('(') && out.endsWith(')')) {
      let depth = 0;
      let wrapsAll = true;
      for (let i = 0; i < out.length; i++) {
        if (out[i] === '(') depth++;
        else if (out[i] === ')') depth--;
        if (depth === 0 && i < out.length - 1) { wrapsAll = false; break; }
      }
      if (wrapsAll && depth === 0) out = out.slice(1, -1);
      else break;
    }
    return out;
  }

  function isAnswerCorrect(q, chosen) {
    if (q.type === 'open') {
      if (!chosen) return false;
      if (q.openKind === 'free') return chosen.selfGrade === 'correct';
      const raw = typeof chosen === 'string' ? chosen : (chosen.text || '');
      if (!raw.trim()) return false;
      if (q.openKind === 'formula') {
        const nf = normalizeFormula(raw);
        return (q.acceptedPatterns || []).some(p => normalizeFormula(p) === nf);
      }
      const nt = normalizeTerm(raw);
      return (q.acceptedPatterns || []).some(p => normalizeTerm(p) === nt);
    }
    if (Array.isArray(q.acceptedAnswers)) return q.acceptedAnswers.includes(chosen);
    return q.answer === chosen;
  }

  function isQuestionAnswered(q, ans, mode) {
    if (q.type === 'open') {
      if (!ans) return false;
      if (mode === 'exam') return typeof ans.text === 'string' && ans.text.trim().length > 0;
      if (q.openKind === 'free') return ans.selfGrade === 'correct' || ans.selfGrade === 'wrong';
      return Boolean(ans.checked);
    }
    return ans !== undefined;
  }

  function formatCorrectAnswer(q) {
    if (q.type === 'open') return escapeHtml(q.canonical || '').replace(/\n/g, '<br>');
    if (Array.isArray(q.acceptedAnswers)) return q.acceptedAnswers.map(i => q.options[i]).join(' / ');
    return q.options[q.answer];
  }

  function formatUserAnswer(q, chosen) {
    if (q.type === 'open') {
      const txt = chosen && typeof chosen.text === 'string' ? chosen.text.trim() : '';
      return txt ? escapeHtml(txt).replace(/\n/g, '<br>') : 'Не дан';
    }
    return chosen !== undefined ? q.options[chosen] : 'Не дан';
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getSourceBadge(q) {
    if (q.isAI) return `<span class="tag ai">${ico('sparkle', 12)} Генерация ИИ</span>`;
    if (q.pack && q.pack.startsWith('nz')) return `<span class="tag success">Новый зачет · Фото</span>`;
    if (q.pack && q.pack.startsWith('att')) return `<span class="tag warning">Аттестация · Фото</span>`;
    if (q.pack && q.pack.startsWith('var')) return `<span class="tag accent">Зачет · Фото</span>`;
    return `<span class="tag info">ЭУМК Варич</span>`;
  }

  function filterBySource(list, source) {
    if (source === 'official') return list.filter(q => !q.isAI);
    if (source === 'ai') return list.filter(q => q.isAI);
    return list;
  }

  function generateBlueprintExam(source) {
    const base = filterBySource(DATA.ALL_QUESTIONS, source || 'all').filter(q => q.type !== 'open');
    const selected = [];
    const usedIds = new Set();
    for (let slot = 1; slot <= 25; slot++) {
      let pool = base.filter(q => q.slot === slot && !usedIds.has(q.id));
      if (pool.length === 0) {
        pool = base.filter(q => !usedIds.has(q.id));
      }
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (picked) {
        usedIds.add(picked.id);
        selected.push(picked);
      }
    }
    return selected;
  }

  // ---------- THEME & SIDEBAR ----------
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', progress.theme);
    const svg = progress.theme === 'dark' ? ico('sun', 16) : ico('moon', 16);
    document.querySelectorAll('.theme-icon, #mobileThemeBtn').forEach(el => { el.innerHTML = svg; });
  }

  function toggleTheme() {
    progress.theme = progress.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    saveProgress();
  }

  function updateSidebarBadges() {
    const st = calcStats();
    const pb = document.getElementById('navPlanBadge');
    const mb = document.getElementById('navMistakesBadge');
    const cb = document.getElementById('navCardsBadge');
    const sr = document.getElementById('sidebarReadiness');
    const sb = document.getElementById('sidebarReadinessBar');
    const tc = document.getElementById('navTestsCount');
    if (pb) pb.textContent = `${st.planPct}%`;
    if (mb) {
      mb.textContent = st.mistakeCount;
      mb.style.display = st.mistakeCount > 0 ? 'inline-flex' : 'none';
    }
    const bdot = document.getElementById('bnavMistakesDot');
    if (bdot) bdot.style.display = st.mistakeCount > 0 ? 'block' : 'none';
    if (cb) cb.textContent = `${st.cardsMastered}/${st.totalCards}`;
    if (sr) sr.textContent = `${st.readiness}%`;
    if (sb) sb.style.width = `${st.readiness}%`;
    if (tc) tc.textContent = st.totalQuestions;
  }

  function closeMobileMenu() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('open');
    document.body.classList.remove('no-scroll');
  }

  function navigate(viewId, param) {
    // Stop active quiz timer if leaving tests unexpectedly? Keep paused cleanly
    ui.view = viewId;
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === viewId));
    document.querySelectorAll('.bnav-item').forEach(b => b.classList.toggle('active', b.dataset.bnav === viewId));
    const target = document.getElementById(`view-${viewId}`);
    if (target) target.classList.add('active');
    closeMobileMenu();

    if (viewId === 'dashboard') renderDashboard();
    else if (viewId === 'plan') renderPlan();
    else if (viewId === 'tests') {
      if (param === 'generator') startQuizSession('generator', 'exam');
      else if (param) startQuizSession(param, param === 'var4' ? 'exam' : 'train');
      else renderTests();
    }
    else if (viewId === 'labs') window.LOGIC_LABS.render(target, param || undefined);
    else if (viewId === 'mistakes') renderMistakes();
    else if (viewId === 'theory') {
      if (param === 'traps') ui.theoryTab = 'traps';
      renderTheory();
    }
    else if (viewId === 'cards') renderCards();
    else if (viewId === 'practice') renderPractice();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- POMODORO TIMER ----------
  function renderPomo() {
    const m = String(Math.floor(pomo.seconds / 60)).padStart(2, '0');
    const s = String(pomo.seconds % 60).padStart(2, '0');
    const disp = document.getElementById('pomoDisplay');
    const lbl = document.getElementById('pomoModeLabel');
    const btn = document.getElementById('pomoToggleBtn');
    const mob = document.getElementById('mobilePomoBtn');
    if (disp) disp.textContent = `${m}:${s}`;
    if (lbl) lbl.textContent = pomo.isWork ? 'Фокус · 25 мин' : 'Перерыв · 5 мин';
    if (btn) btn.textContent = pomo.running ? 'Пауза' : 'Старт';
    if (mob) {
      mob.innerHTML = `${pomo.running ? ico('pause', 13) : ico('timer', 13)} <span>${m}:${s}</span>`;
      mob.classList.toggle('running', pomo.running);
    }
  }

  function togglePomo() {
    if (pomo.running) {
      clearInterval(pomo.timerId);
      pomo.running = false;
    } else {
      pomo.running = true;
      pomo.timerId = setInterval(() => {
        pomo.seconds--;
        if (pomo.seconds <= 0) {
          clearInterval(pomo.timerId);
          pomo.running = false;
          pomo.isWork = !pomo.isWork;
          pomo.seconds = (pomo.isWork ? 25 : 5) * 60;
          toast(pomo.isWork ? 'Перерыв окончен — возвращаемся к логике!' : 'Отличная сессия! 5 минут отдыха без телефона.');
        }
        renderPomo();
      }, 1000);
    }
    renderPomo();
  }

  function initPomodoro() {
    renderPomo();
    document.getElementById('pomoToggleBtn').onclick = togglePomo;
    const mobPomo = document.getElementById('mobilePomoBtn');
    if (mobPomo) mobPomo.onclick = togglePomo;
    document.getElementById('pomoResetBtn').onclick = () => {
      clearInterval(pomo.timerId);
      pomo.running = false;
      pomo.seconds = (pomo.isWork ? 25 : 5) * 60;
      renderPomo();
    };
    document.getElementById('pomoSwitchBtn').onclick = () => {
      clearInterval(pomo.timerId);
      pomo.running = false;
      pomo.isWork = !pomo.isWork;
      pomo.seconds = (pomo.isWork ? 25 : 5) * 60;
      renderPomo();
    };
  }

  // ==================== VIEW 1: DASHBOARD ====================
  function renderDashboard() {
    const st = calcStats();
    const el = document.getElementById('view-dashboard');
    el.innerHTML = `
      <div class="stack">
        <div class="hero-banner">
          <div>
            <div class="page-kicker">БрГТУ · Кафедра гуманитарных наук · Курс В.Н. Варич</div>
            <h1 class="page-title">Подготовка к зачету по логике на максимум за 3 дня</h1>
            <p class="page-subtitle">
              Внутри — <strong>${st.totalQuestions} проверенных вопросов</strong>: <strong>Новый зачет</strong> (3 варианта с письменной частью, 89), старый зачет (75), 4 аттестации (80), 8 тестов ЭУМК (120) + <strong>7 пакетов генерации ИИ (180)</strong>, а также 5 лабораторий и 28 билетов.
            </p>
            <div class="row hero-actions" style="margin-top: 16px;">
              <button class="btn btn-primary" data-go="plan">Открыть план на 3 дня →</button>
              <button class="btn btn-soft" data-go="tests" data-param="generator">${ico('plan', 15)} Симулятор зачета (25 вопр.)</button>
              <button class="btn" data-go="theory" data-param="traps">Топ-15 ловушек Варич</button>
            </div>
          </div>

          <div class="hero-score-box">
            <div class="grade-ring" style="--pct: ${st.readiness}%">
              <span class="grade-ring-val">${st.readiness}%</span>
            </div>
            <div>
              <div class="stat-label">Индекс готовности</div>
              <div style="font-size: 19px; font-weight: 800; margin: 4px 0;">Прогноз: ${st.projectedGrade} / 10</div>
              <div style="font-size: 12.5px; color: var(--ink-secondary);">
                План: ${st.planPct}% · Тесты: ${st.testPct}% · Билеты: ${st.cardsPct}%
              </div>
              <button class="btn btn-sm" id="dashSyncBtn" style="margin-top: 10px;">
                ${ico('sync', 14)} Перенести прогресс (Телефон ↔ ПК)
              </button>
            </div>
          </div>
        </div>

        <div class="grid-4">
          <div class="stat-card">
            <div class="stat-label">Освоено вопросов</div>
            <div class="stat-value">${st.uniqueCorrect}<span style="font-size: 15px; color: var(--ink-muted)">/${st.totalQuestions}</span></div>
            <div class="stat-meta">Решено верно без ошибок</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">План на 3 дня</div>
            <div class="stat-value">${st.planDoneCount}<span style="font-size: 15px; color: var(--ink-muted)">/${st.allPlanTasks}</span></div>
            <div class="stat-meta">Выполнено миссий</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Билеты к зачету</div>
            <div class="stat-value">${st.cardsMastered}<span style="font-size: 15px; color: var(--ink-muted)">/28</span></div>
            <div class="stat-meta">Выучено на «Знаю на 10»</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Банк ошибок</div>
            <div class="stat-value" style="color: ${st.mistakeCount > 0 ? 'var(--danger)' : 'var(--success)'}">${st.mistakeCount}</div>
            <div class="stat-meta">${st.mistakeCount > 0 ? 'Ждут разбора и добития' : 'Ошибок нет — идеально!'}</div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Матрица реального зачета В.Н. Варич (25 слотов)</h2>
              <p class="card-desc">Обратная инженерия Вариантов 2, 3 и 4: в КАЖДОМ варианте одни и те же 25 микро-тем в строгом порядке.</p>
            </div>
            <button class="btn btn-sm btn-primary" data-go="tests" data-param="generator">Сгенерировать новый вариант</button>
          </div>
          <div class="blueprint-grid">
            ${DATA.EXAM_BLUEPRINT.map(b => `
              <div class="blueprint-slot">
                <div class="blueprint-slot-head">
                  <span>Слоты ${b.slots}</span>
                  <span>${b.weight}</span>
                </div>
                <div class="blueprint-slot-title">${b.title}</div>
                <div class="blueprint-slot-desc">${b.desc}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="grid-3">
          <div class="test-pack-card featured">
            <div>
              <span class="tag accent">День 1–2 · Визуальное понимание</span>
              <h3 class="card-title" style="margin-top: 8px;">5 Интерактивных Лабораторий</h3>
              <p class="card-desc">Логический квадрат, Проверщик силлогизмов (I–IV, 19 модусов), Правило СО–ПО, Таблицы истинности и Круги Эйлера.</p>
            </div>
            <button class="btn btn-primary btn-sm" data-go="labs">Открыть лаборатории</button>
          </div>

          <div class="test-pack-card">
            <div>
              <span class="tag warning">Критично для 10/10</span>
              <h3 class="card-title" style="margin-top: 8px;">Реальные фото-варианты</h3>
              <p class="card-desc">Реши Вариант 2 и Вариант 3 в День 2, а Вариант 4 оставь на слепой экзамен с таймером в День 3.</p>
            </div>
            <button class="btn btn-soft btn-sm" data-go="tests">Перейти к тестам</button>
          </div>

          <div class="test-pack-card">
            <div>
              <span class="tag success">Устный ответ · Active Recall</span>
              <h3 class="card-title" style="margin-top: 8px;">28 Вопросов к зачету</h3>
              <p class="card-desc">Официальный список из ЭУМК в формате карточек-перевертышей с планом ответа на 10 баллов.</p>
            </div>
            <button class="btn btn-sm" data-go="cards">Тренировать билеты</button>
          </div>
        </div>
      </div>
    `;

    el.querySelectorAll('[data-go]').forEach(btn => {
      btn.onclick = () => navigate(btn.dataset.go, btn.dataset.param);
    });
    const dsb = el.querySelector('#dashSyncBtn');
    if (dsb) dsb.onclick = openSyncModal;
  }

  // ==================== VIEW 2: 3-DAY PLAN & BEST PRACTICES ====================
  function renderPlan() {
    const st = calcStats();
    const el = document.getElementById('view-plan');
    el.innerHTML = `
      <div class="stack">
        <div class="page-header">
          <div>
            <div class="page-kicker">Научно обоснованный протокол · 72 часа до максимума</div>
            <h1 class="page-title">План «Логика на 10/10 за 3 дня» + Лучшие практики</h1>
            <p class="page-subtitle">Отмечай выполненные шаги — прогресс сохраняется автоматически. Используй встроенный Помодоро-таймер 25/5 в боковом меню.</p>
          </div>
          <div style="min-width: 220px;">
            <div class="readiness-mini-row"><span>Выполнено по плану</span><strong class="mono">${st.planDoneCount}/${st.allPlanTasks} (${st.planPct}%)</strong></div>
            <div class="progress-bar"><div class="progress-fill success" style="width: ${st.planPct}%"></div></div>
          </div>
        </div>

        <div class="card">
          <h2 class="card-title" style="margin-bottom: 14px;">6 лучших практик для рывка по логике за 3 дня</h2>
          <div class="grid-3">
            ${DATA.BEST_PRACTICES.map(p => `
              <div class="callout" style="background: var(--bg);">
                <div class="callout-title" style="font-size: 14.5px; margin-bottom: 6px;">${ico(p.icon, 16)} ${p.title}</div>
                <div style="font-size: 13px; color: var(--ink-secondary); line-height: 1.55;">${p.desc}</div>
              </div>
            `).join('')}
          </div>
        </div>

        ${DATA.THREE_DAY_PLAN.map(d => {
          const doneInDay = d.tasks.filter(t => progress.planDone[t.id]).length;
          return `
            <div class="day-card">
              <div class="day-header">
                <div>
                  <div class="day-num">День ${d.day} · Цель: ${d.goal}</div>
                  <h3 class="card-title" style="margin-top: 2px;">${d.title}</h3>
                  <p class="card-desc">${d.subtitle}</p>
                </div>
                <span class="tag ${doneInDay === d.tasks.length ? 'success' : 'accent'} mono">${doneInDay}/${d.tasks.length}</span>
              </div>
              <div class="day-tasks">
                ${d.tasks.map(t => {
                  const checked = Boolean(progress.planDone[t.id]);
                  return `
                    <div class="plan-task ${checked ? 'done' : ''}">
                      <input type="checkbox" data-plan-check="${t.id}" ${checked ? 'checked' : ''} />
                      <div class="plan-task-body">
                        <div class="row" style="justify-content: space-between;">
                          <span class="plan-task-title">${t.title}</span>
                          <span class="tag mono">${t.time}</span>
                        </div>
                        <div class="plan-task-meta">${t.desc}</div>
                      </div>
                      <button class="btn btn-sm btn-soft plan-task-action" data-plan-go="${t.actionView}" data-plan-param="${t.actionParam || ''}">${t.actionLabel} →</button>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    el.querySelectorAll('[data-plan-check]').forEach(chk => {
      chk.onchange = () => {
        progress.planDone[chk.dataset.planCheck] = chk.checked;
        saveProgress();
        renderPlan();
      };
    });
    el.querySelectorAll('[data-plan-go]').forEach(btn => {
      btn.onclick = () => navigate(btn.dataset.planGo, btn.dataset.planParam || undefined);
    });
  }

  // ==================== VIEW 3: TESTS & EXAM SIMULATOR ====================
  function stopQuizTimer() {
    if (ui.quiz && ui.quiz.timerId) {
      clearInterval(ui.quiz.timerId);
      ui.quiz.timerId = null;
    }
  }

  function startQuizSession(packId, mode, customQuestions, customTitle) {
    stopQuizTimer();
    let questions = [];
    let title = customTitle || '';
    let minutes = 20;

    if (customQuestions) {
      questions = customQuestions;
      minutes = Math.max(8, Math.round(questions.length * 0.8));
    } else if (packId === 'generator') {
      const src = ui.sourceFilter || 'all';
      questions = generateBlueprintExam(src);
      const srcSuffix = src === 'official' ? 'только исходники' : src === 'ai' ? 'только ИИ' : 'все источники';
      title = `Симулятор зачета · Новый вариант (25 слотов · ${srcSuffix})`;
      minutes = 20;
    } else if (packId.startsWith('topic-')) {
      const tNum = Number(packId.split('-')[1]);
      questions = shuffle(filterBySource(DATA.ALL_QUESTIONS.filter(q => q.topic === tNum), ui.sourceFilter));
      title = DATA.TOPIC_NAMES[tNum];
      minutes = Math.max(10, Math.round(questions.length * 0.8));
    } else {
      const pack = DATA.TEST_PACKS.find(p => p.id === packId);
      questions = DATA.ALL_QUESTIONS.filter(q => q.pack === packId);
      title = pack ? `${pack.badge}: ${pack.title}` : 'Тест';
      minutes = pack ? pack.examMinutes : 15;
    }

    if (!questions.length) {
      toast('Нет вопросов для этого режима.');
      renderTests();
      return;
    }

    ui.quiz = {
      packId,
      title,
      mode, // 'train' | 'exam' | 'mistakes'
      questions,
      idx: 0,
      answers: {}, // idx -> chosen option index
      finished: false,
      secondsLeft: mode === 'exam' ? minutes * 60 : null,
      timerId: null
    };

    if (mode === 'exam') {
      ui.quiz.timerId = setInterval(() => {
        if (!ui.quiz || ui.quiz.finished) { stopQuizTimer(); return; }
        ui.quiz.secondsLeft--;
        const tEl = document.getElementById('quizTimerEl');
        if (tEl) {
          const m = String(Math.floor(ui.quiz.secondsLeft / 60)).padStart(2, '0');
          const s = String(ui.quiz.secondsLeft % 60).padStart(2, '0');
          tEl.innerHTML = `${ico('timer', 14)} ${m}:${s}`;
          tEl.classList.toggle('urgent', ui.quiz.secondsLeft <= 120);
        }
        if (ui.quiz.secondsLeft <= 0) {
          finishQuiz();
        }
      }, 1000);
    }

    renderTests();
  }

  function syncFinishedQuizStats() {
    const qz = ui.quiz;
    if (!qz || !qz.finished) return;
    let correctCount = 0;
    qz.questions.forEach((q, i) => {
      const chosen = qz.answers[i];
      if (q.type === 'open' && q.openKind === 'free' && (!chosen || !chosen.selfGrade)) {
        // Pending self-grade in exam mode — do not add to mistakes until graded
        return;
      }
      const ok = isAnswerCorrect(q, chosen);
      if (ok) {
        correctCount++;
        progress.answeredCorrect[q.id] = true;
        if (qz.mode === 'mistakes' && progress.mistakes[q.id]) {
          delete progress.mistakes[q.id];
        }
      } else if (!qz._mistakesLogged || q.openKind === 'free') {
        if (!qz._mistakesLogged) {
          progress.mistakes[q.id] = (progress.mistakes[q.id] || 0) + 1;
        }
      }
    });
    qz._mistakesLogged = true;

    const total = qz.questions.length;
    const pct = Math.round((correctCount / total) * 100);
    const prevBest = progress.packBest[qz.packId];
    if (!prevBest || pct >= prevBest.pct) {
      progress.packBest[qz.packId] = { score: correctCount, total, pct };
    }
    const entry = {
      title: qz.title,
      score: correctCount,
      total,
      pct,
      grade: calcBelarusGrade(pct),
      date: qz._finishDate || new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    };
    qz._finishDate = entry.date;
    if (!qz._historyAdded) {
      progress.history.unshift(entry);
      progress.history = progress.history.slice(0, 12);
      qz._historyAdded = true;
    } else if (progress.history.length > 0) {
      progress.history[0] = entry;
    }
    saveProgress();
  }

  function finishQuiz() {
    if (!ui.quiz || ui.quiz.finished) return;
    stopQuizTimer();
    ui.quiz.finished = true;
    syncFinishedQuizStats();
    renderTests();
  }

  function renderTests() {
    const el = document.getElementById('view-tests');
    if (ui.quiz) {
      renderActiveQuiz(el);
      return;
    }

    const newExamPacks = DATA.TEST_PACKS.filter(p => p.id.startsWith('nz'));
    const realPacks = DATA.TEST_PACKS.filter(p => p.id.startsWith('var'));
    const attPacks = DATA.TEST_PACKS.filter(p => p.id.startsWith('att'));
    const eumkPacks = DATA.TEST_PACKS.filter(p => p.id.startsWith('eumk'));
    const aiPacks = DATA.TEST_PACKS.filter(p => p.isAI);
    const newExamCount = DATA.ALL_QUESTIONS.filter(q => q.pack && q.pack.startsWith('nz')).length;
    const officialCount = DATA.ALL_QUESTIONS.filter(q => !q.isAI).length;
    const aiCount = DATA.ALL_QUESTIONS.filter(q => q.isAI).length;

    el.innerHTML = `
      <div class="stack">
        <div class="page-header">
          <div>
            <div class="page-kicker">${DATA.ALL_QUESTIONS.length} проверенных вопросов · ${officialCount} исходников + ${aiCount} генерации ИИ</div>
            <h1 class="page-title">Тесты и Симулятор Зачета</h1>
            <p class="page-subtitle">Выбери <strong>Режим обучения</strong> (сразу видишь объяснение по ЭУМК) или <strong>Режим зачета</strong> (таймер и 10-балльная шкала). Все сгенерированные ИИ тесты выделены фиолетовым бейджем.</p>
          </div>
          <button class="btn btn-primary" id="launchGeneratorBtn">${ico('plan', 15)} Новый вариант по матрице (25 вопр.)</button>
        </div>

        <div class="new-exam-section-box">
          <div class="card-header" style="margin-bottom: 14px;">
            <div>
              <div class="row" style="margin-bottom: 4px;">
                <span class="tag success">Новый зачет · 30 заданий · ${newExamCount} вопр.</span>
                <span class="tag">25 тестов + 5 письменных заданий (№26–30)</span>
              </div>
              <h2 class="card-title">1. Новый зачет (с фото · Варианты 1, 2, 4)</h2>
              <p class="card-desc">Актуальный формат с открытой письменной частью: запись логических формул с клавиатурой символов (№26), составление силлогизма по модусу с самопроверкой по эталону (№27) и 3 термина одним словом (№28–30). В Варианте 4 вопрос №1 был обрезан на фото — доступны №2–30.</p>
            </div>
          </div>
          <div class="grid-3">
            ${newExamPacks.map(p => renderPackCard(p)).join('')}
          </div>
        </div>

        <div>
          <h2 class="card-title" style="margin-bottom: 12px;">2. Подлинные варианты с зачета (прежний формат · с фото · 75 вопр.)</h2>
          <div class="grid-3">
            ${realPacks.map(p => renderPackCard(p)).join('')}
          </div>
        </div>

        <div>
          <h2 class="card-title" style="margin-bottom: 12px;">3. Аттестация — все 4 варианта (с фото · 80 вопр.)</h2>
          <div class="grid-4">
            ${attPacks.map(p => renderPackCard(p)).join('')}
          </div>
        </div>

        <div class="ai-section-box">
          <div class="card-header" style="margin-bottom: 14px;">
            <div>
              <div class="row" style="margin-bottom: 4px;">
                <span class="tag ai">${ico('sparkle', 13)} Генерация ИИ · ${aiCount} вопросов</span>
                <span class="tag">На базе ЭУМК и методички В.Н. Варич</span>
              </div>
              <h2 class="card-title">4. Дополнительные варианты и интенсивы (сгенерировано ИИ)</h2>
              <p class="card-desc">3 полных экзаменационных варианта по 25-слотовой матрице + 3 тематических интенсива + пакет ловушек. Отлично для набивки скорости, при этом ты всегда видишь, что это ИИ-генерация.</p>
            </div>
          </div>
          <div class="grid-3">
            ${aiPacks.map(p => renderPackCard(p)).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header" style="margin-bottom: 10px;">
            <div>
              <span class="tag info">Точечная отработка + Выбор источника</span>
              <h3 class="card-title" style="margin-top: 8px;">Фильтр по теме и источнику вопросов</h3>
              <p class="card-desc">Выбирай, из какой базы собирать «Новый вариант» и тренировку по темам.</p>
            </div>
          </div>
          <div class="row" style="margin-bottom: 12px;">
            <button class="btn btn-sm ${ui.sourceFilter === 'all' ? 'btn-primary' : ''}" data-src-filter="all">Все (${DATA.ALL_QUESTIONS.length})</button>
            <button class="btn btn-sm ${ui.sourceFilter === 'official' ? 'btn-primary' : ''}" data-src-filter="official">Только исходники: фото + ЭУМК (${officialCount})</button>
            <button class="btn btn-sm ${ui.sourceFilter === 'ai' ? 'btn-ai' : ''}" data-src-filter="ai">${ico('sparkle', 13)} Только генерация ИИ (${aiCount})</button>
          </div>
          <div class="row">
            <select class="select-input" id="topicQuizSelect" style="flex: 1; min-width: 240px;">
              ${Object.entries(DATA.TOPIC_NAMES).map(([num, name]) => {
                const cnt = filterBySource(DATA.ALL_QUESTIONS.filter(q => q.topic === Number(num)), ui.sourceFilter).length;
                return `<option value="${num}">${name} (${cnt} вопр.)</option>`;
              }).join('')}
            </select>
            <button class="btn btn-primary btn-sm" id="startTopicTrainBtn">Обучение по теме</button>
            <button class="btn btn-sm" id="startTopicExamBtn">Зачет по теме</button>
          </div>
        </div>

        <div>
          <h2 class="card-title" style="margin-bottom: 12px;">5. 8 официальных тестов из ЭУМК В.Н. Варич (120 вопр.)</h2>
          <div class="grid-4">
            ${eumkPacks.map(p => renderPackCard(p)).join('')}
          </div>
        </div>
      </div>
    `;

    el.querySelector('#launchGeneratorBtn').onclick = () => startQuizSession('generator', 'exam');
    el.querySelectorAll('[data-src-filter]').forEach(btn => {
      btn.onclick = () => { ui.sourceFilter = btn.dataset.srcFilter; renderTests(); };
    });
    el.querySelectorAll('[data-start-pack]').forEach(btn => {
      btn.onclick = () => startQuizSession(btn.dataset.startPack, btn.dataset.mode);
    });
    el.querySelector('#startTopicTrainBtn').onclick = () => {
      const t = el.querySelector('#topicQuizSelect').value;
      startQuizSession(`topic-${t}`, 'train');
    };
    el.querySelector('#startTopicExamBtn').onclick = () => {
      const t = el.querySelector('#topicQuizSelect').value;
      startQuizSession(`topic-${t}`, 'exam');
    };
  }

  function renderPackCard(p) {
    const best = progress.packBest[p.id];
    const cardCls = p.isAI ? 'ai-card' : (p.newExam ? 'new-exam-card' : (p.attestation ? 'att-card' : (p.featured ? 'featured' : '')));
    const badgeCls = p.isAI ? 'ai' : (p.newExam ? 'success' : (p.attestation ? 'warning' : (p.featured ? 'accent' : '')));
    const primaryBtnCls = p.isAI ? 'btn-ai' : (p.newExam ? 'btn-success' : 'btn-primary');
    const examBtnLabel = p.attestation ? `Таймер (${p.examMinutes}м)` : `Зачет (${p.examMinutes}м)`;
    return `
      <div class="test-pack-card ${cardCls}">
        <div>
          <div class="row" style="justify-content: space-between; margin-bottom: 6px;">
            <span class="tag ${badgeCls}">${p.isAI ? ico('sparkle', 12) + ' ' : ''}${p.badge}</span>
            ${best ? `<span class="tag ${best.pct >= 88 ? 'success' : 'warning'} mono">${best.score}/${best.total} (${best.pct}%)</span>` : `<span class="tag mono">${p.count} вопр.</span>`}
          </div>
          <h3 class="card-title">${p.title}</h3>
          <p class="card-desc">${p.desc}</p>
        </div>
        <div class="row">
          <button class="btn ${primaryBtnCls} btn-sm" data-start-pack="${p.id}" data-mode="train">Обучение</button>
          <button class="btn btn-sm" data-start-pack="${p.id}" data-mode="exam">${examBtnLabel}</button>
        </div>
      </div>
    `;
  }

  function renderActiveQuiz(el) {
    const qz = ui.quiz;
    if (qz.finished) {
      let correctCount = 0;
      qz.questions.forEach((q, i) => {
        if (isAnswerCorrect(q, qz.answers[i])) correctCount++;
      });
      const total = qz.questions.length;
      const pct = Math.round((correctCount / total) * 100);
      const grade = calcBelarusGrade(pct);
      const freeItems = qz.questions.map((q, i) => ({ q, i, chosen: qz.answers[i] }))
        .filter(x => x.q.type === 'open' && x.q.openKind === 'free');
      const wrongItems = qz.questions.map((q, i) => ({ q, i, chosen: qz.answers[i] }))
        .filter(x => !(x.q.type === 'open' && x.q.openKind === 'free' && (!x.chosen || !x.chosen.selfGrade)) && !isAnswerCorrect(x.q, x.chosen));

      el.innerHTML = `
        <div class="quiz-shell stack">
          <div class="card">
            <div class="row" style="justify-content: space-between; margin-bottom: 16px;">
              <div>
                <div class="page-kicker">${qz.title}</div>
                <h1 class="page-title">Протокол проверки</h1>
              </div>
              <div class="row">
                <button class="btn btn-soft" id="quizRetryBtn">Пройти еще раз</button>
                <button class="btn" id="quizExitBtn">К списку тестов</button>
              </div>
            </div>

            <div class="grid-3" style="margin-bottom: 18px;">
              <div class="callout ${pct >= 88 ? 'success' : pct >= 56 ? 'warning' : 'danger'}">
                <div class="stat-label">Результат</div>
                <div class="stat-value">${correctCount}/${total} (${pct}%)</div>
              </div>
              <div class="callout accent">
                <div class="stat-label">Оценка (шкала 10 б.)</div>
                <div class="stat-value">${grade} / 10</div>
              </div>
              <div class="callout">
                <div class="stat-label">Ошибок в протоколе</div>
                <div class="stat-value">${wrongItems.length}</div>
              </div>
            </div>

            ${freeItems.length > 0 ? `
              <div class="stack" style="gap: 12px; margin-bottom: 18px;">
                <h3 class="card-title">Самопроверка письменного силлогизма (${freeItems.length})</h3>
                ${freeItems.map(item => {
                  const sg = item.chosen && item.chosen.selfGrade;
                  return `
                    <div class="callout ${sg === 'correct' ? 'success' : sg === 'wrong' ? 'danger' : 'warning'}">
                      <div class="row" style="justify-content: space-between; margin-bottom: 6px;">
                        <span class="tag mono">Задание №${item.q.slot} · Письменное</span>
                        <span class="tag ${sg === 'correct' ? 'success' : sg === 'wrong' ? 'danger' : 'warning'}">
                          ${sg === 'correct' ? 'Зачтено' : sg === 'wrong' ? 'Не зачтено' : 'Нужна самопроверка'}
                        </span>
                      </div>
                      <div style="font-weight: 700; margin-bottom: 8px;">${item.q.q}</div>
                      <div style="font-size: 13px; margin-bottom: 8px;">
                        <strong>Твой силлогизм:</strong><br>${formatUserAnswer(item.q, item.chosen)}
                      </div>
                      <div class="open-canonical-box" style="margin-bottom: 10px;">
                        <div style="font-size: 12px; font-weight: 700; color: var(--success);">Эталонный пример:</div>
                        <div class="open-canonical-text">${formatCorrectAnswer(item.q)}</div>
                        ${item.q.checklist ? `<ul class="open-checklist">${item.q.checklist.map(c => `<li>${c}</li>`).join('')}</ul>` : ''}
                      </div>
                      <div class="row">
                        <button class="btn btn-sm ${sg === 'correct' ? 'btn-success' : ''}" data-free-grade="${item.i}" data-grade="correct">${ico('check', 14)} Зачесть (мой пример верный)</button>
                        <button class="btn btn-sm ${sg === 'wrong' ? 'btn-danger' : ''}" data-free-grade="${item.i}" data-grade="wrong">${ico('cross', 14)} Не зачесть (в Банк ошибок)</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}

            ${wrongItems.length === 0 ? `
              <div class="callout success">
                <div class="callout-title">Безупречно! 100% точность!</div>
                <div>Ни одной ошибки. Ты полностью контролируешь этот блок материала.</div>
              </div>
            ` : `
              <h3 class="card-title" style="margin-bottom: 12px;">Подробный разбор ошибок (${wrongItems.length})</h3>
              <div class="stack" style="gap: 12px;">
                ${wrongItems.map(item => `
                  <div class="callout danger">
                    <div class="row" style="justify-content: space-between; margin-bottom: 6px;">
                      <span class="tag mono">Вопрос №${item.i + 1} · Слот #${item.q.slot}</span>
                      ${getSourceBadge(item.q)}
                    </div>
                    <div style="font-weight: 700; margin-bottom: 6px;">${item.q.q}</div>
                    <div style="font-size: 13px; margin-bottom: 4px;">
                      Твой ответ: <strong>${formatUserAnswer(item.q, item.chosen)}</strong>
                    </div>
                    <div style="font-size: 13px; color: var(--success); margin-bottom: 6px;">
                      Правильный ответ: <strong>${formatCorrectAnswer(item.q)}</strong>
                    </div>
                    <div style="font-size: 13px; color: var(--ink-secondary);">${item.q.explain}</div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>
      `;

      el.querySelectorAll('[data-free-grade]').forEach(b => {
        b.onclick = () => {
          const qi = Number(b.dataset.freeGrade);
          const gradeVal = b.dataset.grade;
          const qq = qz.questions[qi];
          const cur = qz.answers[qi] || { text: '' };
          cur.selfGrade = gradeVal;
          qz.answers[qi] = cur;
          if (gradeVal === 'correct') {
            progress.answeredCorrect[qq.id] = true;
            if (progress.mistakes[qq.id]) delete progress.mistakes[qq.id];
          } else {
            progress.mistakes[qq.id] = (progress.mistakes[qq.id] || 0) + 1;
          }
          syncFinishedQuizStats();
          renderTests();
        };
      });

      el.querySelector('#quizRetryBtn').onclick = () => startQuizSession(qz.packId, qz.mode, qz.mode === 'mistakes' ? qz.questions : null, qz.title);
      el.querySelector('#quizExitBtn').onclick = () => { stopQuizTimer(); ui.quiz = null; renderTests(); };
      return;
    }

    const q = qz.questions[qz.idx];
    const chosen = qz.answers[qz.idx];
    const isOpen = q.type === 'open';
    const showFeedback = (qz.mode === 'train' || qz.mode === 'mistakes') && isQuestionAnswered(q, chosen, qz.mode);
    const isBookmarked = Boolean(progress.bookmarks[q.id]);
    const letters = ['а', 'б', 'в', 'г', 'д'];

    const timerHtml = qz.mode === 'exam' && qz.secondsLeft !== null
      ? `<span class="quiz-timer ${qz.secondsLeft <= 120 ? 'urgent' : ''}" id="quizTimerEl">${ico('timer', 14)} ${String(Math.floor(qz.secondsLeft / 60)).padStart(2, '0')}:${String(qz.secondsLeft % 60).padStart(2, '0')}</span>`
      : `<span class="tag accent">${qz.mode === 'mistakes' ? 'Работа над ошибками' : 'Режим обучения'}</span>`;

    let bodyHtml = '';
    if (isOpen) {
      const curText = chosen && typeof chosen.text === 'string' ? chosen.text : '';
      const revealed = Boolean(chosen && chosen.revealed);
      if (q.openKind === 'free') {
        bodyHtml = `
          <div class="open-answer-box">
            <textarea class="open-textarea" id="openAnswerInput" placeholder="${escapeHtml(q.placeholder || 'Запиши свой силлогизм...')}" ${showFeedback ? 'disabled' : ''}>${escapeHtml(curText)}</textarea>
            ${qz.mode === 'exam' ? `
              <div style="font-size: 12.5px; color: var(--ink-secondary);">
                В режиме зачета текст сохраняется автоматически — после завершения ты сверишь его с эталоном и выставишь зачет.
              </div>
            ` : (!revealed && !showFeedback ? `
              <div class="row">
                <button class="btn btn-primary btn-sm" id="revealFreeBtn">${ico('check', 14)} Показать эталон и проверить себя</button>
              </div>
            ` : `
              <div class="open-canonical-box">
                <div style="font-size: 12.5px; font-weight: 700; color: var(--success);">Эталонный силлогизм и чеклист:</div>
                <div class="open-canonical-text">${formatCorrectAnswer(q)}</div>
                ${q.checklist ? `<ul class="open-checklist">${q.checklist.map(c => `<li>${c}</li>`).join('')}</ul>` : ''}
              </div>
              ${!showFeedback ? `
                <div class="row">
                  <button class="btn btn-success btn-sm" id="selfGradeOkBtn">${ico('check', 14)} Мой силлогизм верный</button>
                  <button class="btn btn-danger btn-sm" id="selfGradeBadBtn">${ico('cross', 14)} Ошибся (в Банк ошибок)</button>
                </div>
              ` : ''}
            `)}
          </div>
        `;
      } else {
        const isFormula = q.openKind === 'formula';
        const symKeys = ['∧', '∨', '∨̲', '→', '↔', '¬', '(', ')'];
        bodyHtml = `
          <div class="open-answer-box">
            <input type="text" class="open-input ${isFormula ? 'mono' : ''}" id="openAnswerInput" autocomplete="off" placeholder="${escapeHtml(q.placeholder || 'Введи ответ...')}" value="${escapeHtml(curText)}" ${showFeedback ? 'disabled' : ''} />
            ${isFormula ? `<div class="formula-live-preview" id="formulaLivePreview">${curText.trim() ? `<span>Формула:</span> <strong class="mono">${escapeHtml(curText)}</strong>` : '<span>Подсказка: вводи буквы (p, q, r или a, b, c) и нажимай знаки ниже (можно также &, ->, <->, !)</span>'}</div>` : ''}
            ${isFormula && !showFeedback ? `
              <div class="sym-toolbar">
                <span class="sym-toolbar-label">Вставить знак:</span>
                ${symKeys.map(sym => `<button type="button" class="sym-key" data-insert-sym="${sym}">${sym}</button>`).join('')}
              </div>
            ` : ''}
            ${qz.mode === 'exam' ? `
              <div style="font-size: 12.5px; color: var(--ink-secondary);">
                ${isFormula ? 'Можно использовать любые буквы (p, q, r или a, b, c) — ответ сохраняется автоматически.' : 'Ответ сохраняется автоматически (регистр и буква ё не влияют).'}
              </div>
            ` : (!showFeedback ? `
              <div class="row">
                <button class="btn btn-primary btn-sm" id="checkOpenBtn">${ico('check', 14)} Проверить ответ</button>
                <span style="font-size: 12px; color: var(--ink-muted);">или нажми Enter</span>
              </div>
            ` : '')}
          </div>
        `;
      }
    } else {
      bodyHtml = `
        <div class="options-list">
          ${q.options.map((opt, oi) => {
            let cls = '';
            if (showFeedback) {
              if (isAnswerCorrect(q, oi)) cls = 'correct';
              else if (chosen === oi) cls = 'wrong';
            } else if (chosen === oi) {
              cls = 'selected';
            }
            return `
              <button class="option-btn ${cls}" data-opt-idx="${oi}" ${showFeedback ? 'disabled' : ''}>
                <span class="option-letter">${letters[oi]}</span>
                <span>${opt}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
    }

    el.innerHTML = `
      <div class="quiz-shell">
        <div class="quiz-topbar">
          <div>
            <div class="page-kicker">${qz.title}</div>
            <div style="font-size: 13px; color: var(--ink-secondary);">Вопрос ${qz.idx + 1} из ${qz.questions.length} · ${DATA.TOPIC_NAMES[q.topic]}</div>
          </div>
          <div class="row">
            ${timerHtml}
            <button class="btn btn-sm" id="quizExitTopBtn">Выйти</button>
          </div>
        </div>

        <div class="quiz-dots">
          ${qz.questions.map((qq, i) => {
            const ans = qz.answers[i];
            let cls = i === qz.idx ? 'current' : '';
            if (isQuestionAnswered(qq, ans, qz.mode)) {
              if (qz.mode === 'exam') cls += ' answered';
              else cls += isAnswerCorrect(qq, ans) ? ' correct' : ' wrong';
            }
            return `<button class="quiz-dot ${cls}" data-jump-q="${i}">${i + 1}</button>`;
          }).join('')}
        </div>

        <div class="question-card ${q.isAI ? 'is-ai-q' : ''}">
          <div class="row" style="justify-content: space-between;">
            <div class="row" style="gap: 6px;">
              <span class="tag mono">${isOpen ? `Письменное · №${q.slot}` : `Слот #${q.slot}`}</span>
              ${getSourceBadge(q)}
            </div>
            <button class="btn btn-sm ${isBookmarked ? 'btn-soft' : ''}" id="toggleBookmarkBtn">
              ${isBookmarked ? `${ico('starFilled', 14)} В закладках` : `${ico('star', 14)} В закладки`}
            </button>
          </div>

          <div class="question-text">${q.q}</div>

          ${bodyHtml}

          ${showFeedback ? `
            <div class="explanation-box ${isAnswerCorrect(q, chosen) ? 'correct' : 'wrong'}">
              <strong>${isAnswerCorrect(q, chosen) ? `${ico('check', 15)} Верно!` : `${ico('cross', 15)} Ошибка! Вопрос добавлен в Банк ошибок.`}</strong>
              ${isOpen && q.openKind !== 'free' ? `<div style="margin-top: 5px;">Эталонный ответ: <strong class="mono">${formatCorrectAnswer(q)}</strong></div>` : ''}
              <div style="margin-top: 5px;">${q.explain}</div>
            </div>
          ` : ''}

          <div class="quiz-nav-bar">
            <button class="btn btn-sm" id="quizPrevBtn" ${qz.idx === 0 ? 'disabled' : ''}>← Назад</button>
            <div class="row" style="justify-content: flex-end; flex: 1;">
              <span style="font-size: 11.5px; color: var(--ink-muted);" class="mono keyboard-hint">${isOpen ? 'Письменный ввод' : `Клавиши: 1–${q.options.length}, Enter`}</span>
              ${qz.idx < qz.questions.length - 1
                ? `<button class="btn btn-primary btn-sm" id="quizNextBtn">Дальше →</button>`
                : `<button class="btn btn-success btn-sm" id="quizFinishBtn">Завершить и проверить ${ico('check', 14)}</button>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    el.querySelector('#quizExitTopBtn').onclick = () => { stopQuizTimer(); ui.quiz = null; renderTests(); };
    el.querySelectorAll('[data-jump-q]').forEach(b => b.onclick = () => { qz.idx = Number(b.dataset.jumpQ); renderTests(); });
    el.querySelector('#toggleBookmarkBtn').onclick = () => {
      if (progress.bookmarks[q.id]) delete progress.bookmarks[q.id];
      else progress.bookmarks[q.id] = true;
      saveProgress();
      renderTests();
    };
    el.querySelectorAll('[data-opt-idx]').forEach(b => {
      b.onclick = () => selectQuizOption(Number(b.dataset.optIdx));
    });

    if (isOpen) {
      const inp = el.querySelector('#openAnswerInput');
      if (inp) {
        inp.oninput = () => {
          const prev = qz.answers[qz.idx] || {};
          qz.answers[qz.idx] = { ...prev, text: inp.value };
          const fp = el.querySelector('#formulaLivePreview');
          if (fp) {
            fp.innerHTML = inp.value.trim()
              ? `<span>Формула:</span> <strong class="mono">${escapeHtml(inp.value)}</strong>`
              : '<span>Подсказка: вводи буквы (p, q, r или a, b, c) и нажимай знаки ниже (можно также &, ->, <->, !)</span>';
          }
          if (qz.mode === 'exam') {
            const dot = el.querySelector(`[data-jump-q="${qz.idx}"]`);
            if (dot) dot.classList.toggle('answered', inp.value.trim().length > 0);
          }
        };
        if (q.openKind !== 'free' && !showFeedback && qz.mode !== 'exam') {
          inp.onkeydown = (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submitOpenAnswer(inp.value);
            }
          };
        }
      }
      el.querySelectorAll('[data-insert-sym]').forEach(btn => {
        btn.onclick = () => {
          if (!inp || inp.disabled) return;
          const sym = btn.dataset.insertSym;
          const start = inp.selectionStart != null ? inp.selectionStart : inp.value.length;
          const end = inp.selectionEnd != null ? inp.selectionEnd : inp.value.length;
          inp.value = inp.value.slice(0, start) + sym + inp.value.slice(end);
          const pos = start + sym.length;
          inp.focus();
          inp.setSelectionRange(pos, pos);
          inp.dispatchEvent(new Event('input'));
        };
      });
      const checkBtn = el.querySelector('#checkOpenBtn');
      if (checkBtn && inp) checkBtn.onclick = () => submitOpenAnswer(inp.value);

      const revBtn = el.querySelector('#revealFreeBtn');
      if (revBtn && inp) {
        revBtn.onclick = () => {
          const prev = qz.answers[qz.idx] || {};
          qz.answers[qz.idx] = { ...prev, text: inp.value, revealed: true };
          renderTests();
        };
      }
      const okBtn = el.querySelector('#selfGradeOkBtn');
      const badBtn = el.querySelector('#selfGradeBadBtn');
      if (okBtn) okBtn.onclick = () => submitFreeSelfGrade('correct');
      if (badBtn) badBtn.onclick = () => submitFreeSelfGrade('wrong');
    }

    const prev = el.querySelector('#quizPrevBtn');
    const next = el.querySelector('#quizNextBtn');
    const fin = el.querySelector('#quizFinishBtn');
    if (prev) prev.onclick = () => { qz.idx--; renderTests(); };
    if (next) next.onclick = () => { qz.idx++; renderTests(); };
    if (fin) fin.onclick = () => finishQuiz();
    const curDot = el.querySelector('.quiz-dot.current');
    if (curDot) curDot.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  function submitOpenAnswer(rawText) {
    const qz = ui.quiz;
    if (!qz || qz.finished) return;
    const q = qz.questions[qz.idx];
    if (!rawText || !rawText.trim()) {
      toast('Сначала введи ответ в поле.');
      return;
    }
    const ansObj = { text: rawText, checked: true };
    qz.answers[qz.idx] = ansObj;
    if (qz.mode === 'train' || qz.mode === 'mistakes') {
      if (isAnswerCorrect(q, ansObj)) {
        progress.answeredCorrect[q.id] = true;
        if (qz.mode === 'mistakes' && progress.mistakes[q.id]) {
          delete progress.mistakes[q.id];
          toast(`Ошибка закрыта! Осталось в банке: ${Object.keys(progress.mistakes).length}`);
        }
      } else {
        progress.mistakes[q.id] = (progress.mistakes[q.id] || 0) + 1;
      }
      saveProgress();
    }
    renderTests();
  }

  function submitFreeSelfGrade(gradeVal) {
    const qz = ui.quiz;
    if (!qz || qz.finished) return;
    const q = qz.questions[qz.idx];
    const prev = qz.answers[qz.idx] || { text: '' };
    qz.answers[qz.idx] = { ...prev, revealed: true, selfGrade: gradeVal };
    if (qz.mode === 'train' || qz.mode === 'mistakes') {
      if (gradeVal === 'correct') {
        progress.answeredCorrect[q.id] = true;
        if (qz.mode === 'mistakes' && progress.mistakes[q.id]) {
          delete progress.mistakes[q.id];
          toast(`Ошибка закрыта! Осталось в банке: ${Object.keys(progress.mistakes).length}`);
        }
      } else {
        progress.mistakes[q.id] = (progress.mistakes[q.id] || 0) + 1;
      }
      saveProgress();
    }
    renderTests();
  }

  function selectQuizOption(optIdx) {
    const qz = ui.quiz;
    if (!qz || qz.finished) return;
    const q = qz.questions[qz.idx];
    if ((qz.mode === 'train' || qz.mode === 'mistakes') && qz.answers[qz.idx] !== undefined) return;

    qz.answers[qz.idx] = optIdx;
    if (qz.mode === 'train' || qz.mode === 'mistakes') {
      if (isAnswerCorrect(q, optIdx)) {
        progress.answeredCorrect[q.id] = true;
        if (qz.mode === 'mistakes' && progress.mistakes[q.id]) {
          delete progress.mistakes[q.id];
          toast(`Ошибка закрыта! Осталось в банке: ${Object.keys(progress.mistakes).length}`);
        }
      } else {
        progress.mistakes[q.id] = (progress.mistakes[q.id] || 0) + 1;
      }
      saveProgress();
    }
    renderTests();
  }

  // ==================== VIEW 5: MISTAKE BANK ====================
  function renderMistakes() {
    const el = document.getElementById('view-mistakes');
    const mistakeQs = DATA.ALL_QUESTIONS.filter(q => progress.mistakes[q.id]);
    const bookmarkedQs = DATA.ALL_QUESTIONS.filter(q => progress.bookmarks[q.id]);

    el.innerHTML = `
      <div class="stack">
        <div class="page-header">
          <div>
            <div class="page-kicker">Интервальное повторение слабых мест</div>
            <h1 class="page-title">Банк ошибок и закладки</h1>
            <p class="page-subtitle">Каждый промах в тестах попадает сюда автоматически. Ответь верно в режиме «Добить ошибки» — и вопрос исчезнет из списка.</p>
          </div>
          <div class="row">
            ${mistakeQs.length > 0 ? `<button class="btn btn-primary" id="drillMistakesBtn">${ico('mistakes', 15)} Добить все ошибки (${mistakeQs.length})</button>` : ''}
            ${bookmarkedQs.length > 0 ? `<button class="btn btn-soft" id="drillBookmarksBtn">${ico('starFilled', 14)} Тренировать закладки (${bookmarkedQs.length})</button>` : ''}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Активные ошибки (${mistakeQs.length})</h2>
            ${mistakeQs.length > 0 ? `<button class="btn btn-sm btn-danger" id="clearAllMistakesBtn">Очистить список</button>` : ''}
          </div>
          ${mistakeQs.length === 0 ? `
            <div class="callout success">
              <div class="callout-title">Банк ошибок пуст!</div>
              <div>Отлично — либо ты еще не решал тесты, либо уже закрыл все свои промахи. Перейди в «Тесты и симулятор», чтобы проверить знания.</div>
            </div>
          ` : `
            <div class="stack" style="gap: 10px;">
              ${mistakeQs.map(q => `
                <div class="callout danger">
                  <div class="row" style="justify-content: space-between; margin-bottom: 4px;">
                    <div class="row" style="gap: 6px;">
                      <span class="tag danger">Ошибок: ${progress.mistakes[q.id]}</span>
                      ${getSourceBadge(q)}
                    </div>
                    <button class="btn btn-sm" data-remove-mistake="${q.id}">Убрать</button>
                  </div>
                  <div style="font-weight: 700; margin-bottom: 4px;">${q.q}</div>
                  <div style="font-size: 13px; color: var(--success); margin-bottom: 4px;">Правильный ответ: <strong>${formatCorrectAnswer(q)}</strong></div>
                  <div style="font-size: 13px; color: var(--ink-secondary);">${q.explain}</div>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        ${bookmarkedQs.length > 0 ? `
          <div class="card">
            <h2 class="card-title" style="margin-bottom: 12px;">Закладки (${bookmarkedQs.length})</h2>
            <div class="stack" style="gap: 10px;">
              ${bookmarkedQs.map(q => `
                <div class="callout accent">
                  <div class="row" style="justify-content: space-between; margin-bottom: 4px;">
                    <div class="row" style="gap: 6px;">
                      <span class="tag accent">Слот #${q.slot}</span>
                      ${getSourceBadge(q)}
                    </div>
                    <button class="btn btn-sm" data-remove-bm="${q.id}">Убрать ${ico('starFilled', 13)}</button>
                  </div>
                  <div style="font-weight: 700; margin-bottom: 4px;">${q.q}</div>
                  <div style="font-size: 13px; color: var(--success);">Ответ: <strong>${formatCorrectAnswer(q)}</strong></div>
                  <div style="font-size: 13px; color: var(--ink-secondary); margin-top: 3px;">${q.explain}</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    const dm = el.querySelector('#drillMistakesBtn');
    if (dm) dm.onclick = () => {
      ui.view = 'tests';
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.getElementById('view-tests').classList.add('active');
      document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === 'tests'));
      startQuizSession('mistakes', 'mistakes', shuffle(mistakeQs), 'Работа над ошибками');
    };
    const db = el.querySelector('#drillBookmarksBtn');
    if (db) db.onclick = () => {
      ui.view = 'tests';
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.getElementById('view-tests').classList.add('active');
      document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === 'tests'));
      startQuizSession('bookmarks', 'train', shuffle(bookmarkedQs), 'Тренировка по закладкам');
    };
    const clr = el.querySelector('#clearAllMistakesBtn');
    if (clr) clr.onclick = () => { progress.mistakes = {}; saveProgress(); renderMistakes(); toast('Банк ошибок очищен'); };
    el.querySelectorAll('[data-remove-mistake]').forEach(b => b.onclick = () => { delete progress.mistakes[b.dataset.removeMistake]; saveProgress(); renderMistakes(); });
    el.querySelectorAll('[data-remove-bm]').forEach(b => b.onclick = () => { delete progress.bookmarks[b.dataset.removeBm]; saveProgress(); renderMistakes(); });
  }

  // ==================== VIEW 6: THEORY & TOP-15 TRAPS ====================
  function renderTheory() {
    const el = document.getElementById('view-theory');
    const q = ui.theorySearch.trim().toLowerCase();
    const filteredLectures = DATA.LECTURES.filter(l => !q || (l.title + ' ' + l.summary + ' ' + l.html).toLowerCase().includes(q));

    el.innerHTML = `
      <div class="stack">
        <div class="page-header">
          <div>
            <div class="page-kicker">ЭУМК-Логика-2023 (В.Н. Варич) · Без воды</div>
            <h1 class="page-title">Сжатый конспект и Топ-15 ловушек зачета</h1>
            <p class="page-subtitle">Вся 76-страничная теория упакована в 9 структурированных модулей + шпаргалка по самым хитрым вопросам тестов.</p>
          </div>
        </div>

        <div class="tabs">
          <button class="tab-btn ${ui.theoryTab === 'lectures' ? 'active' : ''}" data-th-tab="lectures">9 Лекций ЭУМК</button>
          <button class="tab-btn ${ui.theoryTab === 'traps' ? 'active' : ''}" data-th-tab="traps">${ico('warn', 15)} Топ-15 ловушек Варич</button>
        </div>

        ${ui.theoryTab === 'lectures' ? `
          <div class="row" style="justify-content: space-between;">
            <input class="search-input" id="theorySearchInput" style="max-width: 440px;" placeholder="Поиск по конспекту (например: сорит, апагогическое, СО–ПО)..." value="${ui.theorySearch}" />
            <div class="row">
              <button class="btn btn-sm" id="expandAllLectures">Развернуть все</button>
              <button class="btn btn-sm" id="collapseAllLectures">Свернуть все</button>
            </div>
          </div>
          <div id="theoryLecturesList"></div>
        ` : `
          <div class="grid-2">
            ${DATA.TRAPS.map(t => `
              <div class="trap-card">
                <div class="row" style="justify-content: space-between; margin-bottom: 6px;">
                  <span class="tag warning mono">ЛОВУШКА #${t.num}</span>
                </div>
                <h3 class="card-title" style="margin-bottom: 6px;">${t.title}</h3>
                <div style="font-size: 13px; color: var(--danger); margin-bottom: 8px;"><strong>Где ошибаются:</strong> ${t.trap}</div>
                <div style="font-size: 13.5px; line-height: 1.55;"><strong>Как брать 100%:</strong> ${t.rule}</div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;

    el.querySelectorAll('[data-th-tab]').forEach(b => b.onclick = () => { ui.theoryTab = b.dataset.thTab; renderTheory(); });
    function updateLecturesList() {
      const box = el.querySelector('#theoryLecturesList');
      if (!box) return;
      const term = ui.theorySearch.trim().toLowerCase();
      const list = DATA.LECTURES.filter(l => !term || (l.title + ' ' + l.summary + ' ' + l.html).toLowerCase().includes(term));
      box.innerHTML = list.length === 0
        ? '<div class="callout">Ничего не найдено по запросу.</div>'
        : list.map(l => {
          const isOpen = Boolean(ui.theoryOpen[l.id]) || Boolean(term);
          return `
            <div class="theory-section">
              <button class="theory-header" data-toggle-lec="${l.id}">
                <div>
                  <div style="font-weight: 700; font-size: 15.5px;">${l.title}</div>
                  <div style="font-size: 13px; color: var(--ink-secondary); margin-top: 2px;">${l.summary}</div>
                </div>
                <span class="mono" style="font-size: 18px; color: var(--accent);">${isOpen ? '−' : '+'}</span>
              </button>
              ${isOpen ? `<div class="theory-body">${l.html}</div>` : ''}
            </div>
          `;
        }).join('');
      box.querySelectorAll('[data-toggle-lec]').forEach(b => b.onclick = () => {
        const id = Number(b.dataset.toggleLec);
        ui.theoryOpen[id] = !ui.theoryOpen[id];
        updateLecturesList();
      });
    }
    updateLecturesList();
    const inp = el.querySelector('#theorySearchInput');
    if (inp) {
      inp.oninput = () => {
        ui.theorySearch = inp.value;
        updateLecturesList();
      };
    }
    const ea = el.querySelector('#expandAllLectures');
    const ca = el.querySelector('#collapseAllLectures');
    if (ea) ea.onclick = () => { DATA.LECTURES.forEach(l => ui.theoryOpen[l.id] = true); updateLecturesList(); };
    if (ca) ca.onclick = () => { ui.theoryOpen = {}; updateLecturesList(); };
  }

  // ==================== VIEW 7: 28 EXAM FLASHCARDS ====================
  function renderCards() {
    const el = document.getElementById('view-cards');
    const st = calcStats();
    const filtered = DATA.EXAM_CARDS.filter(c => {
      const s = progress.cardStatus[c.id] || 'new';
      if (ui.cardsFilter === 'all') return true;
      if (ui.cardsFilter === 'todo') return s !== 'mastered';
      return s === ui.cardsFilter;
    });

    if (ui.cardIdx >= filtered.length) ui.cardIdx = 0;
    const card = filtered[ui.cardIdx];

    el.innerHTML = `
      <div class="stack">
        <div class="page-header">
          <div>
            <div class="page-kicker">Активное припоминание (Active Recall) · Метод Фейнмана</div>
            <h1 class="page-title">28 Вопросов к зачету (из ЭУМК)</h1>
            <p class="page-subtitle">Проговори ответ вслух → кликни по карточке (или нажми Пробел), чтобы свериться с эталоном → оцени уверенность.</p>
          </div>
          <div style="min-width: 210px;">
            <div class="readiness-mini-row"><span>Выучено на «10»</span><strong class="mono">${st.cardsMastered}/28</strong></div>
            <div class="progress-bar"><div class="progress-fill success" style="width: ${st.cardsPct}%"></div></div>
          </div>
        </div>

        <div class="row" style="justify-content: space-between;">
          <div class="row">
            ${[
              ['all', `Все (${DATA.EXAM_CARDS.length})`],
              ['todo', `Осталось выучить (${28 - st.cardsMastered})`],
              ['hard', 'Не знаю'],
              ['review', 'Повторить'],
              ['mastered', 'Знаю на 10']
            ].map(([k, lbl]) => `<button class="btn btn-sm ${ui.cardsFilter === k ? 'btn-primary' : ''}" data-card-filter="${k}">${lbl}</button>`).join('')}
          </div>
        </div>

        ${!card ? `
          <div class="callout success">
            <div class="callout-title">В этой категории нет карточек!</div>
            <div>Переключи фильтр на «Все», чтобы просмотреть весь список 28 билетов.</div>
          </div>
        ` : `
          <div class="flashcard-stage">
            <div class="flashcard" id="activeFlashcard">
              <div>
                <div class="row" style="justify-content: space-between;">
                  <span class="tag accent mono">Билет ${card.id} / 28 · ${ui.cardIdx + 1} из ${filtered.length}</span>
                  <span class="tag ${progress.cardStatus[card.id] === 'mastered' ? 'success' : progress.cardStatus[card.id] === 'hard' ? 'danger' : progress.cardStatus[card.id] === 'review' ? 'warning' : ''}">
                    ${progress.cardStatus[card.id] === 'mastered' ? 'Знаю на 10' : progress.cardStatus[card.id] === 'hard' ? 'Не знаю' : progress.cardStatus[card.id] === 'review' ? 'Повторить' : 'Новый'}
                  </span>
                </div>
                <div class="flashcard-q">${card.q}</div>
                ${ui.cardFlipped ? `<div class="flashcard-answer">${card.a}</div>` : `
                  <div style="color: var(--ink-muted); font-size: 14px; margin-top: 24px;">
                    Попробуй сформулировать определение, схему/правила и пример вслух — затем нажми на карточку, чтобы открыть эталонный ответ.
                  </div>
                `}
              </div>
              <div class="row" style="justify-content: space-between; margin-top: 20px; font-size: 12px; color: var(--ink-muted);">
                <span>${DATA.TOPIC_NAMES[card.topic]}</span>
                <span class="mono">${ui.cardFlipped ? 'Клик — скрыть' : 'Клик / Пробел — показать ответ'}</span>
              </div>
            </div>

            <div class="flashcard-controls">
              <div class="flashcard-nav-group row">
                <button class="btn btn-sm" id="cardPrevBtn">← Предыдущий</button>
                <button class="btn btn-sm" id="cardNextBtn">Следующий →</button>
              </div>
              <div class="flashcard-rate-group">
                <button class="btn btn-sm btn-danger" data-rate-card="hard">Не знаю</button>
                <button class="btn btn-sm" style="background: var(--warning-soft); color: var(--warning); border-color: var(--warning-border);" data-rate-card="review">Повторить</button>
                <button class="btn btn-sm btn-success" data-rate-card="mastered">Знаю на 10 ${ico('check', 14)}</button>
              </div>
            </div>
          </div>
        `}

        <div class="card">
          <h3 class="card-title" style="margin-bottom: 12px;">Быстрая карта всех 28 билетов</h3>
          <div class="quiz-dots">
            ${DATA.EXAM_CARDS.map((c, idx) => {
              const s = progress.cardStatus[c.id];
              const cls = s === 'mastered' ? 'correct' : s === 'hard' ? 'wrong' : s === 'review' ? 'current' : '';
              return `<button class="quiz-dot ${cls}" style="width: 34px; height: 34px;" data-jump-card="${idx}" title="${c.q}">${c.id}</button>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    el.querySelectorAll('[data-card-filter]').forEach(b => b.onclick = () => {
      ui.cardsFilter = b.dataset.cardFilter;
      ui.cardIdx = 0;
      ui.cardFlipped = false;
      renderCards();
    });
    const fc = el.querySelector('#activeFlashcard');
    if (fc) {
      fc.onclick = () => { ui.cardFlipped = !ui.cardFlipped; renderCards(); };
      let touchX = 0;
      fc.addEventListener('touchstart', (e) => { touchX = e.changedTouches[0].clientX; }, { passive: true });
      fc.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 55 && filtered.length > 1) {
          e.preventDefault();
          ui.cardIdx = dx < 0
            ? (ui.cardIdx + 1) % filtered.length
            : (ui.cardIdx - 1 + filtered.length) % filtered.length;
          ui.cardFlipped = false;
          renderCards();
        }
      });
    }
    const cp = el.querySelector('#cardPrevBtn'), cn = el.querySelector('#cardNextBtn');
    if (cp) cp.onclick = () => { ui.cardIdx = (ui.cardIdx - 1 + filtered.length) % filtered.length; ui.cardFlipped = false; renderCards(); };
    if (cn) cn.onclick = () => { ui.cardIdx = (ui.cardIdx + 1) % filtered.length; ui.cardFlipped = false; renderCards(); };
    el.querySelectorAll('[data-rate-card]').forEach(b => b.onclick = () => {
      if (!card) return;
      progress.cardStatus[card.id] = b.dataset.rateCard;
      saveProgress();
      ui.cardFlipped = false;
      if (ui.cardIdx < filtered.length - 1) ui.cardIdx++;
      renderCards();
    });
    el.querySelectorAll('[data-jump-card]').forEach(b => b.onclick = () => {
      ui.cardsFilter = 'all';
      ui.cardIdx = Number(b.dataset.jumpCard);
      ui.cardFlipped = false;
      renderCards();
    });
  }

  // ==================== VIEW 8: PRACTICE & GLOSSARY ====================
  function renderPractice() {
    const el = document.getElementById('view-practice');
    const q = ui.practiceSearch.trim().toLowerCase();
    const filteredGlossary = DATA.GLOSSARY.filter(g => !q || (g.term + ' ' + g.def).toLowerCase().includes(q));

    el.innerHTML = `
      <div class="stack">
        <div class="page-header">
          <div>
            <div class="page-kicker">Методические указания (БрГТУ, 2022) + Словарь терминов</div>
            <h1 class="page-title">Практикум с разборами и Словарь логики</h1>
            <p class="page-subtitle">Типовые упражнения из методички с пошаговыми решениями и мгновенный поиск по ${DATA.GLOSSARY.length} терминам курса.</p>
          </div>
        </div>

        <div class="tabs">
          <button class="tab-btn ${ui.practiceTab === 'tasks' ? 'active' : ''}" data-pr-tab="tasks">${ico('practice', 15)} Решенные задачи методички</button>
          <button class="tab-btn ${ui.practiceTab === 'glossary' ? 'active' : ''}" data-pr-tab="glossary">${ico('theory', 15)} Словарь терминов (${DATA.GLOSSARY.length})</button>
        </div>

        ${ui.practiceTab === 'tasks' ? `
          <div class="stack">
            ${DATA.PRACTICE_TASKS.map((cat, ci) => `
              <div class="card">
                <h2 class="card-title" style="margin-bottom: 14px;">${cat.category}</h2>
                <div class="stack" style="gap: 12px;">
                  ${cat.items.map((item, ii) => {
                    const key = `${ci}-${ii}`;
                    const open = Boolean(ui.revealedSolutions[key]);
                    return `
                      <div class="practice-item">
                        <div style="font-weight: 600; font-size: 14.5px; margin-bottom: 10px;">${item.q}</div>
                        <button class="btn btn-sm ${open ? 'btn-soft' : 'btn-primary'}" data-reveal-sol="${key}">
                          ${open ? 'Скрыть разбор' : 'Показать пошаговое решение'}
                        </button>
                        ${open ? `<div class="solution-reveal">${item.a}</div>` : ''}
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="stack">
            <input class="search-input" id="glossarySearchInput" placeholder="Введи термин (например: апагогическое, сорит, логомахия, экзистенциальное)..." value="${ui.practiceSearch}" />
            <div class="grid-2" id="glossaryGrid"></div>
          </div>
        `}
      </div>
    `;

    el.querySelectorAll('[data-pr-tab]').forEach(b => b.onclick = () => { ui.practiceTab = b.dataset.prTab; renderPractice(); });
    el.querySelectorAll('[data-reveal-sol]').forEach(b => b.onclick = () => {
      const k = b.dataset.revealSol;
      ui.revealedSolutions[k] = !ui.revealedSolutions[k];
      renderPractice();
    });
    function updateGlossaryGrid() {
      const grid = el.querySelector('#glossaryGrid');
      if (!grid) return;
      const term = ui.practiceSearch.trim().toLowerCase();
      const list = DATA.GLOSSARY.filter(g => !term || (g.term + ' ' + g.def).toLowerCase().includes(term));
      grid.innerHTML = list.length === 0
        ? '<div class="callout">Термин не найден.</div>'
        : list.map(g => `
          <div class="glossary-item">
            <div class="glossary-term">${g.term}</div>
            <div style="font-size: 13.5px; color: var(--ink-secondary);">${g.def}</div>
          </div>
        `).join('');
    }
    updateGlossaryGrid();
    const gi = el.querySelector('#glossarySearchInput');
    if (gi) {
      gi.oninput = () => {
        ui.practiceSearch = gi.value;
        updateGlossaryGrid();
      };
    }
  }

  // ==================== EXPORT / IMPORT PROGRESS ====================
  function isPlainObj(v) {
    return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  }

  function sanitizeProgress(raw) {
    if (!isPlainObj(raw)) {
      throw new Error('Неверный формат данных: ожидается объект прогресса.');
    }
    const knownKeys = ['planDone', 'answeredCorrect', 'mistakes', 'bookmarks', 'packBest', 'cardStatus', 'history', 'theme'];
    if (!knownKeys.some(k => k in raw)) {
      throw new Error('Это не файл/код прогресса тренажера по логике.');
    }
    const cleanBoolMap = (obj) => {
      const out = {};
      if (isPlainObj(obj)) {
        Object.entries(obj).forEach(([k, v]) => { if (v) out[String(k)] = true; });
      }
      return out;
    };
    const cleanMistakes = {};
    if (isPlainObj(raw.mistakes)) {
      Object.entries(raw.mistakes).forEach(([k, v]) => {
        const n = Number(v);
        if (n > 0) cleanMistakes[String(k)] = Math.round(n);
      });
    }
    const cleanPackBest = {};
    if (isPlainObj(raw.packBest)) {
      Object.entries(raw.packBest).forEach(([k, v]) => {
        if (isPlainObj(v) && Number.isFinite(Number(v.score)) && Number.isFinite(Number(v.total)) && Number(v.total) > 0) {
          const score = Math.max(0, Math.round(Number(v.score)));
          const total = Math.max(1, Math.round(Number(v.total)));
          const pct = Math.min(100, Math.max(0, Math.round(Number.isFinite(Number(v.pct)) ? Number(v.pct) : (score / total) * 100)));
          cleanPackBest[String(k)] = { score, total, pct };
        }
      });
    }
    const validCardStates = new Set(['hard', 'review', 'mastered']);
    const cleanCardStatus = {};
    if (isPlainObj(raw.cardStatus)) {
      Object.entries(raw.cardStatus).forEach(([k, v]) => {
        if (validCardStates.has(v)) cleanCardStatus[String(k)] = v;
      });
    }
    const cleanHistory = Array.isArray(raw.history)
      ? raw.history.filter(isPlainObj).slice(0, 12).map(h => ({
        title: String(h.title || 'Тест').slice(0, 120),
        score: Math.max(0, Math.round(Number(h.score) || 0)),
        total: Math.max(1, Math.round(Number(h.total) || 1)),
        pct: Math.min(100, Math.max(0, Math.round(Number(h.pct) || 0))),
        grade: Math.min(10, Math.max(0, Math.round(Number(h.grade) || 0))),
        date: String(h.date || '').slice(0, 20)
      }))
      : [];

    return {
      theme: raw.theme === 'dark' ? 'dark' : 'light',
      planDone: cleanBoolMap(raw.planDone),
      answeredCorrect: cleanBoolMap(raw.answeredCorrect),
      mistakes: cleanMistakes,
      bookmarks: cleanBoolMap(raw.bookmarks),
      packBest: cleanPackBest,
      cardStatus: cleanCardStatus,
      history: cleanHistory
    };
  }

  function mergeProgress(base, inc) {
    const cardRank = { hard: 1, review: 2, mastered: 3 };
    const mergedCards = { ...base.cardStatus };
    Object.entries(inc.cardStatus).forEach(([k, v]) => {
      if (!mergedCards[k] || cardRank[v] >= cardRank[mergedCards[k]]) mergedCards[k] = v;
    });

    const mergedBest = { ...base.packBest };
    Object.entries(inc.packBest).forEach(([k, v]) => {
      if (!mergedBest[k] || v.pct > mergedBest[k].pct || (v.pct === mergedBest[k].pct && v.score > mergedBest[k].score)) {
        mergedBest[k] = v;
      }
    });

    const mergedMistakes = { ...base.mistakes };
    Object.entries(inc.mistakes).forEach(([k, v]) => {
      mergedMistakes[k] = Math.max(mergedMistakes[k] || 0, v);
    });

    const histKey = h => `${h.title}|${h.score}|${h.total}|${h.date}`;
    const seenHist = new Set();
    const mergedHistory = [...inc.history, ...base.history].filter(h => {
      const k = histKey(h);
      if (seenHist.has(k)) return false;
      seenHist.add(k);
      return true;
    }).slice(0, 12);

    return {
      theme: base.theme,
      planDone: { ...base.planDone, ...inc.planDone },
      answeredCorrect: { ...base.answeredCorrect, ...inc.answeredCorrect },
      mistakes: mergedMistakes,
      bookmarks: { ...base.bookmarks, ...inc.bookmarks },
      packBest: mergedBest,
      cardStatus: mergedCards,
      history: mergedHistory
    };
  }

  function encodeSyncCode(dataObj) {
    const payload = { app: 'logic-bstu-v1', exportedAt: new Date().toISOString(), data: dataObj };
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return 'LOGIC1:' + btoa(bin);
  }

  function decodeSyncInput(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) throw new Error('Вставь код прогресса или выбери файл .json.');
    let parsed;
    try {
      if (trimmed.startsWith('LOGIC1:')) {
        const b64 = trimmed.slice(7).replace(/\s+/g, '');
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const json = new TextDecoder().decode(bytes);
        parsed = JSON.parse(json);
      } else {
        parsed = JSON.parse(trimmed);
      }
    } catch (e) {
      throw new Error('Код или файл поврежден — убедись, что он скопирован целиком (начинается с LOGIC1: или { ).');
    }
    const data = (isPlainObj(parsed) && parsed.app === 'logic-bstu-v1' && isPlainObj(parsed.data)) ? parsed.data : parsed;
    return sanitizeProgress(data);
  }

  function applyImportedProgress(rawText) {
    const incoming = decodeSyncInput(rawText);
    if (ui.syncMode === 'replace') {
      progress = incoming;
      applyTheme();
    } else {
      progress = mergeProgress(progress, incoming);
    }
    saveProgress();
    const st = calcStats();
    closeSyncModal();
    navigate(ui.view);
    toast(`Прогресс загружен! Готовность: ${st.readiness}% (${st.uniqueCorrect} вопр., ${st.cardsMastered}/28 билетов)`);
  }

  function downloadProgressFile() {
    const payload = { app: 'logic-bstu-v1', exportedAt: new Date().toISOString(), data: progress };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `logic-progress-${dateTag}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Файл logic-progress-${dateTag}.json скачан!`);
  }

  function copySyncCodeToClipboard(code, fallbackTextarea) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => {
        toast('Код прогресса скопирован! Отправь его себе (например, в Telegram).');
      }).catch(() => {
        if (fallbackTextarea) {
          fallbackTextarea.focus();
          fallbackTextarea.select();
          try { document.execCommand('copy'); toast('Код прогресса скопирован!'); } catch (e) { toast('Выдели код в поле и скопируй вручную.'); }
        }
      });
    } else if (fallbackTextarea) {
      fallbackTextarea.focus();
      fallbackTextarea.select();
      try { document.execCommand('copy'); toast('Код прогресса скопирован!'); } catch (e) { toast('Выдели код в поле и скопируй вручную.'); }
    }
  }

  function openSyncModal() {
    closeMobileMenu();
    ui.syncError = '';
    const bd = document.getElementById('syncModalBackdrop');
    if (!bd) return;
    renderSyncModal();
    bd.classList.add('open');
    bd.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
  }

  function closeSyncModal() {
    const bd = document.getElementById('syncModalBackdrop');
    if (!bd) return;
    bd.classList.remove('open');
    bd.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
  }

  function renderSyncModal() {
    const body = document.getElementById('syncModalBody');
    if (!body) return;
    const st = calcStats();
    const syncCode = encodeSyncCode(progress);

    body.innerHTML = `
      <div class="callout accent">
        <div class="callout-title">Текущий прогресс на этом устройстве</div>
        <div style="font-size: 13px;">
          Готовность: <strong>${st.readiness}%</strong> · Вопросов: <strong>${st.uniqueCorrect}</strong> · Билетов: <strong>${st.cardsMastered}/28</strong> · План: <strong>${st.planDoneCount}/${st.allPlanTasks}</strong> · Ошибок: <strong>${st.mistakeCount}</strong>
        </div>
      </div>

      <div class="stack" style="gap: 10px;">
        <div>
          <h3 class="card-title" style="font-size: 15px;">1. Экспорт (забрать прогресс отсюда)</h3>
          <p class="card-desc">Самый быстрый способ перекинуть с телефона на ПК — скопировать код и отправить себе в Telegram / Избранное, либо скачать файл <code>.json</code>.</p>
        </div>
        <textarea class="sync-textarea" id="syncExportArea" readonly>${syncCode}</textarea>
        <div class="row">
          <button class="btn btn-primary btn-sm" id="copySyncCodeBtn">${ico('copy', 14)} Скопировать код</button>
          <button class="btn btn-sm" id="downloadSyncFileBtn">${ico('download', 14)} Скачать файл (.json)</button>
        </div>
      </div>

      <div class="stack" style="border-top: 1px solid var(--border); padding-top: 14px; gap: 10px;">
        <div>
          <h3 class="card-title" style="font-size: 15px;">2. Импорт (загрузить прогресс сюда)</h3>
          <p class="card-desc">Выбери режим, затем вставь код <code>LOGIC1:...</code> или открой ранее скачанный файл <code>.json</code>.</p>
        </div>

        <div class="sync-mode-group">
          <label class="sync-mode-opt ${ui.syncMode === 'merge' ? 'active' : ''}">
            <input type="radio" name="syncMode" value="merge" ${ui.syncMode === 'merge' ? 'checked' : ''} />
            <div>
              <strong>Объединить</strong>
              <div style="color: var(--ink-secondary); font-size: 11.5px;">Сохранит достижения с обоих устройств (лучшие баллы и выученные билеты).</div>
            </div>
          </label>
          <label class="sync-mode-opt ${ui.syncMode === 'replace' ? 'active' : ''}">
            <input type="radio" name="syncMode" value="replace" ${ui.syncMode === 'replace' ? 'checked' : ''} />
            <div>
              <strong>Заменить полностью</strong>
              <div style="color: var(--ink-secondary); font-size: 11.5px;">Точная копия с другого устройства (перезапишет локальный прогресс).</div>
            </div>
          </label>
        </div>

        <textarea class="sync-textarea" id="syncImportArea" placeholder="Вставь сюда код LOGIC1:... или содержимое JSON-файла"></textarea>

        ${ui.syncError ? `<div class="callout danger" style="padding: 10px 12px; font-size: 13px;">${ico('warn', 14)} ${ui.syncError}</div>` : ''}

        <div class="row">
          <button class="btn btn-success btn-sm" id="applySyncCodeBtn">${ico('check', 14)} Применить код</button>
          <button class="btn btn-soft btn-sm" id="pickSyncFileBtn">${ico('upload', 14)} Загрузить из файла (.json)</button>
          <input type="file" id="syncFileInput" accept=".json,.txt,application/json,text/plain" style="display: none;" />
        </div>
      </div>
    `;

    const expArea = body.querySelector('#syncExportArea');
    expArea.onclick = () => expArea.select();
    body.querySelector('#copySyncCodeBtn').onclick = () => copySyncCodeToClipboard(syncCode, expArea);
    body.querySelector('#downloadSyncFileBtn').onclick = downloadProgressFile;

    body.querySelectorAll('input[name="syncMode"]').forEach(r => {
      r.onchange = () => {
        ui.syncMode = r.value;
        const val = body.querySelector('#syncImportArea').value;
        renderSyncModal();
        const ni = body.querySelector('#syncImportArea');
        if (ni) ni.value = val;
      };
    });

    body.querySelector('#applySyncCodeBtn').onclick = () => {
      const val = body.querySelector('#syncImportArea').value;
      try {
        applyImportedProgress(val);
      } catch (err) {
        ui.syncError = err.message;
        renderSyncModal();
        const ni = body.querySelector('#syncImportArea');
        if (ni) ni.value = val;
      }
    };

    const fileInp = body.querySelector('#syncFileInput');
    body.querySelector('#pickSyncFileBtn').onclick = () => fileInp.click();
    fileInp.onchange = () => {
      const file = fileInp.files && fileInp.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          applyImportedProgress(String(reader.result || ''));
        } catch (err) {
          ui.syncError = err.message;
          renderSyncModal();
        }
      };
      reader.onerror = () => {
        ui.syncError = 'Не удалось прочитать файл.';
        renderSyncModal();
      };
      reader.readAsText(file, 'utf-8');
    };
  }

  // ---------- GLOBAL KEYBOARD SHORTCUTS ----------
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const bd = document.getElementById('syncModalBackdrop');
      if (bd && bd.classList.contains('open')) {
        closeSyncModal();
        return;
      }
    }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

    // Active quiz hotkeys: 1-4 select option, Enter advances
    if (ui.view === 'tests' && ui.quiz && !ui.quiz.finished) {
      const q = ui.quiz.questions[ui.quiz.idx];
      if (q.type !== 'open' && ['1', '2', '3', '4', '5'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < q.options.length) selectQuizOption(idx);
      } else if (e.key === 'Enter' || e.key === 'ArrowRight') {
        if (ui.quiz.idx < ui.quiz.questions.length - 1) {
          ui.quiz.idx++;
          renderTests();
        } else {
          finishQuiz();
        }
      } else if (e.key === 'ArrowLeft' && ui.quiz.idx > 0) {
        ui.quiz.idx--;
        renderTests();
      }
    }

    // Flashcard hotkeys: Space flips
    if (ui.view === 'cards' && e.code === 'Space') {
      e.preventDefault();
      ui.cardFlipped = !ui.cardFlipped;
      renderCards();
    }
  });

  // ---------- BOOTSTRAP ----------
  function init() {
    document.querySelectorAll('[data-icon]').forEach(el => {
      el.innerHTML = ico(el.dataset.icon, Number(el.dataset.iconSize) || 16);
    });
    applyTheme();
    updateSidebarBadges();
    initPomodoro();

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.onclick = () => {
        if (btn.dataset.view === 'tests' && ui.view === 'tests' && ui.quiz) {
          stopQuizTimer();
          ui.quiz = null;
        }
        navigate(btn.dataset.view);
      };
    });

    document.querySelectorAll('.bnav-item').forEach(btn => {
      btn.onclick = () => {
        if (btn.dataset.bnav === 'tests' && ui.view === 'tests' && ui.quiz) {
          stopQuizTimer();
          ui.quiz = null;
        }
        navigate(btn.dataset.bnav);
      };
    });

    document.getElementById('themeToggleBtn').onclick = toggleTheme;
    document.getElementById('mobileThemeBtn').onclick = toggleTheme;
    document.getElementById('mobileMenuBtn').onclick = () => {
      const open = document.getElementById('sidebar').classList.toggle('open');
      document.getElementById('sidebarOverlay').classList.toggle('open');
      document.body.classList.toggle('no-scroll', open);
    };
    document.getElementById('sidebarOverlay').onclick = closeMobileMenu;

    document.getElementById('openSyncModalBtn').onclick = openSyncModal;
    const closeSyncBtn = document.getElementById('closeSyncModalBtn');
    if (closeSyncBtn) {
      closeSyncBtn.innerHTML = ico('cross', 16);
      closeSyncBtn.onclick = closeSyncModal;
    }
    const syncBd = document.getElementById('syncModalBackdrop');
    if (syncBd) {
      syncBd.onclick = (e) => { if (e.target === syncBd) closeSyncModal(); };
    }

    document.getElementById('resetProgressBtn').onclick = () => {
      if (confirm('Сбросить весь сохраненный прогресс (план, тесты, ошибки, билеты)?')) {
        const curTheme = progress.theme;
        progress = { theme: curTheme, planDone: {}, answeredCorrect: {}, mistakes: {}, bookmarks: {}, packBest: {}, cardStatus: {}, history: [] };
        saveProgress();
        navigate(ui.view);
        toast('Прогресс сброшен');
      }
    };

    navigate('dashboard');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
