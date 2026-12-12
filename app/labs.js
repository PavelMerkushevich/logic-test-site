/* =========================================================
   INTERACTIVE LOGIC LABORATORIES (5 Visual Trainers)
   1. Logical Square (A-E-I-O)
   2. Syllogism Checker & Figure Explorer (I-IV, 19 moods)
   3. Term Distribution (СО-ПО) & Immediate Inferences
   4. Truth Tables & EUMK Formula Comparator
   5. Euler Circles (Concept Relations)
   ========================================================= */

window.LOGIC_LABS = (function () {
  const symIcon = (name, size) => window.LOGIC_SYM ? window.LOGIC_SYM.icon(name, size) : '';
  const state = {
    activeLab: 'square',
    // Lab 1: Square
    sqType: 'A',
    sqVal: 'T',
    sqExampleIdx: 0,
    sqQuiz: null,
    sqQuizResult: null,
    // Lab 2: Syllogism
    sylFig: 1,
    sylMaj: 'A',
    sylMin: 'A',
    sylCon: 'A',
    sylDrillIdx: 0,
    sylDrillAns: null,
    // Lab 3: Distribution & Immediate
    distType: 'A',
    distIsDef: false,
    distQuizIdx: 0,
    distQuizAns: null,
    // Lab 4: Truth tables
    ttP: true,
    ttQ: true,
    ttPairIdx: 0,
    // Lab 5: Euler
    eulerSelected: 'identity',
    eulerQuizIdx: 0,
    eulerQuizAns: null
  };

  // ---------- LAB 1: LOGICAL SQUARE ----------
  const SQ_EXAMPLES = [
    {
      name: 'Студенты и логика',
      A: 'Все студенты нашей группы сдали логику.',
      E: 'Ни один студент нашей группы не сдал логику.',
      I: 'Некоторые студенты нашей группы сдали логику.',
      O: 'Некоторые студенты нашей группы не сдали логику.'
    },
    {
      name: 'Птицы и плавание',
      A: 'Все птицы умеют плавать.',
      E: 'Ни одна птица не умеет плавать.',
      I: 'Некоторые птицы умеют плавать.',
      O: 'Некоторые птицы не умеют плавать.'
    },
    {
      name: 'Металлы и электропроводность',
      A: 'Все металлы проводят электричество.',
      E: 'Ни один металл не проводит электричество.',
      I: 'Некоторые металлы проводят электричество.',
      O: 'Некоторые металлы не проводят электричество.'
    }
  ];

  // Exact Aristotelian Logical Square inference table
  const SQ_RULES = {
    A_T: { A: 'T', E: 'F', I: 'T', O: 'F', notes: { E: 'Ложно (противность: A и E не могут быть оба И)', I: 'Истинно (подчинение сверху вниз: A → I)', O: 'Ложно (противоречие: противоположное значение)' } },
    A_F: { A: 'F', E: 'U', I: 'U', O: 'T', notes: { E: 'Неопределенно (противные A и E могут быть оба Л)', I: 'Неопределенно (ложность вниз не передается)', O: 'Истинно (противоречие: A и O не бывают оба Л)' } },
    E_T: { A: 'F', E: 'T', I: 'F', O: 'T', notes: { A: 'Ложно (противность: не бывают оба И)', I: 'Ложно (противоречие с E)', O: 'Истинно (подчинение сверху вниз: E → O)' } },
    E_F: { A: 'U', E: 'F', I: 'T', O: 'U', notes: { A: 'Неопределенно (A и E могут быть оба Л)', I: 'Истинно (противоречие с E)', O: 'Неопределенно (ложность вниз не передается)' } },
    I_T: { A: 'U', E: 'F', I: 'T', O: 'U', notes: { A: 'Неопределенно (истинность вверх не передается!)', E: 'Ложно (противоречие с I)', O: 'Неопределенно (подпротивные I и O могут быть оба И)' } },
    I_F: { A: 'F', E: 'T', I: 'F', O: 'T', notes: { A: 'Ложно (подчинение: ложность идет ВВЕРХ!)', E: 'Истинно (противоречие с I)', O: 'Истинно (подпротивность: не бывают оба Л)' } },
    O_T: { A: 'F', E: 'U', I: 'U', O: 'T', notes: { A: 'Ложно (противоречие с O)', E: 'Неопределенно (истинность вверх не идет)', I: 'Неопределенно (I и O могут быть оба И)' } },
    O_F: { A: 'T', E: 'F', I: 'T', O: 'F', notes: { A: 'Истинно (противоречие с O)', E: 'Ложно (подчинение: ложность идет ВВЕРХ!)', I: 'Истинно (подпротивность: I и O не бывают оба Л)' } }
  };

  function genSquareQuiz() {
    const types = ['A', 'E', 'I', 'O'];
    const from = types[Math.floor(Math.random() * 4)];
    const others = types.filter(t => t !== from);
    const to = others[Math.floor(Math.random() * others.length)];
    const val = Math.random() < 0.5 ? 'T' : 'F';
    const expected = SQ_RULES[`${from}_${val}`][to];
    state.sqQuiz = { from, val, to, expected, note: SQ_RULES[`${from}_${val}`].notes[to] };
    state.sqQuizResult = null;
  }

  function renderSquareLab() {
    const res = SQ_RULES[`${state.sqType}_${state.sqVal}`];
    const ex = SQ_EXAMPLES[state.sqExampleIdx];
    const statusLabel = v => v === 'T' ? 'ИСТИНА' : v === 'F' ? 'ЛОЖЬ' : 'НЕОПР.';
    const statusFill = v => v === 'T' ? 'var(--success-soft)' : v === 'F' ? 'var(--danger-soft)' : 'var(--warning-soft)';
    const statusStroke = v => v === 'T' ? 'var(--success)' : v === 'F' ? 'var(--danger)' : 'var(--warning)';
    const statusText = v => v === 'T' ? 'var(--success)' : v === 'F' ? 'var(--danger)' : 'var(--warning)';

    if (!state.sqQuiz) genSquareQuiz();

    return `
      <div class="lab-grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Интерактивный Логический Квадрат</h3>
              <p class="card-desc">Выбери исходное суждение и его значение — квадрат вычислит остальные три.</p>
            </div>
            <select class="select-input" id="sqExampleSelect">
              ${SQ_EXAMPLES.map((e, i) => `<option value="${i}" ${i === state.sqExampleIdx ? 'selected' : ''}>${e.name}</option>`).join('')}
            </select>
          </div>

          <div class="row" style="margin-bottom: 14px;">
            <span class="tag">Задать исходное:</span>
            ${['A', 'E', 'I', 'O'].map(t => `<button class="btn btn-sm ${state.sqType === t ? 'btn-primary' : ''}" data-sq-type="${t}">${t}</button>`).join('')}
            <span style="margin: 0 4px; color: var(--ink-muted)">=</span>
            <button class="btn btn-sm ${state.sqVal === 'T' ? 'btn-success' : ''}" data-sq-val="T">ИСТИНА</button>
            <button class="btn btn-sm ${state.sqVal === 'F' ? 'btn-danger' : ''}" data-sq-val="F">ЛОЖЬ</button>
          </div>

          <div class="square-svg-wrap">
            <svg viewBox="0 0 440 310" width="100%" style="max-width: 440px;">
              <!-- Diagonals (Contradiction) -->
              <line x1="95" y1="68" x2="345" y2="242" stroke="var(--danger)" stroke-width="2" stroke-dasharray="6,4" opacity="0.7" />
              <line x1="345" y1="68" x2="95" y2="242" stroke="var(--danger)" stroke-width="2" stroke-dasharray="6,4" opacity="0.7" />
              <!-- Top (Contrariety) -->
              <line x1="115" y1="52" x2="325" y2="52" stroke="var(--accent)" stroke-width="2.5" />
              <!-- Bottom (Subcontrariety) -->
              <line x1="115" y1="258" x2="325" y2="258" stroke="var(--info)" stroke-width="2.5" />
              <!-- Sides (Subalternation) -->
              <line x1="65" y1="90" x2="65" y2="220" stroke="var(--success)" stroke-width="2.5" />
              <line x1="375" y1="90" x2="375" y2="220" stroke="var(--success)" stroke-width="2.5" />

              <!-- Edge Labels -->
              <rect x="160" y="34" width="120" height="22" rx="6" fill="var(--bg-elevated)" stroke="var(--border)" />
              <text x="220" y="49" text-anchor="middle" font-size="11" font-weight="700" fill="var(--accent)">ПРОТИВНОСТЬ</text>

              <rect x="148" y="250" width="144" height="22" rx="6" fill="var(--bg-elevated)" stroke="var(--border)" />
              <text x="220" y="265" text-anchor="middle" font-size="11" font-weight="700" fill="var(--info)">ПОДПРОТИВНОСТЬ</text>

              <rect x="155" y="143" width="130" height="24" rx="6" fill="var(--bg-elevated)" stroke="var(--danger-border)" />
              <text x="220" y="159" text-anchor="middle" font-size="11" font-weight="700" fill="var(--danger)">ПРОТИВОРЕЧИЕ</text>

              <text x="20" y="160" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--success)" transform="rotate(-90 20 160)">ПОДЧИНЕНИЕ</text>
              <text x="422" y="160" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--success)" transform="rotate(90 422 160)">ПОДЧИНЕНИЕ</text>
              <path d="M61 212 L65 220 L69 212" fill="none" stroke="var(--success)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M371 212 L375 220 L379 212" fill="none" stroke="var(--success)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />

              <!-- Nodes -->
              ${[
                { k: 'A', x: 18, y: 18, sub: 'Все S суть P' },
                { k: 'E', x: 328, y: 18, sub: 'Ни один S не P' },
                { k: 'I', x: 18, y: 222, sub: 'Некоторые S суть P' },
                { k: 'O', x: 328, y: 222, sub: 'Некоторые S не P' }
              ].map(n => `
                <g class="sq-node" data-sq-node="${n.k}">
                  <rect x="${n.x}" y="${n.y}" width="96" height="70" rx="12"
                    fill="${statusFill(res[n.k])}"
                    stroke="${statusStroke(res[n.k])}"
                    stroke-width="${state.sqType === n.k ? '3.5' : '2'}" />
                  <text x="${n.x + 48}" y="${n.y + 26}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="22" font-weight="800" fill="${statusText(res[n.k])}">${n.k}</text>
                  <text x="${n.x + 48}" y="${n.y + 44}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700" fill="${statusText(res[n.k])}">${statusLabel(res[n.k])}</text>
                  <text x="${n.x + 48}" y="${n.y + 60}" text-anchor="middle" font-size="9.5" fill="var(--ink-secondary)">${n.sub}</text>
                </g>
              `).join('')}
            </svg>
          </div>
        </div>

        <div class="stack">
          <div class="card">
            <h3 class="card-title" style="margin-bottom: 10px;">Вывод для «${ex.name}»</h3>
            <div class="stack" style="gap: 8px;">
              ${['A', 'E', 'I', 'O'].map(k => {
                const v = res[k];
                const cls = v === 'T' ? 'success' : v === 'F' ? 'danger' : 'warning';
                return `
                  <div class="callout ${cls}" style="padding: 10px 13px;">
                    <div class="row" style="justify-content: space-between; margin-bottom: 3px;">
                      <strong class="mono">${k} ${state.sqType === k ? '(ДАНО)' : ''}</strong>
                      <span class="tag ${cls}">${statusLabel(v)}</span>
                    </div>
                    <div style="font-weight: 600; font-size: 13.5px;">${ex[k]}</div>
                    ${res.notes[k] ? `<div style="font-size: 12px; color: var(--ink-secondary); margin-top: 3px;">${res.notes[k]}</div>` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="card">
            <div class="card-header" style="margin-bottom: 8px;">
              <h3 class="card-title">${symIcon('plan', 15)} Блиц по квадрату</h3>
              <button class="btn btn-sm" id="sqNextQuizBtn">Новая задача</button>
            </div>
            <p style="margin: 0 0 12px; font-size: 14.5px;">
              Если суждение <span class="formula">${state.sqQuiz.from}</span> — <strong>${state.sqQuiz.val === 'T' ? 'ИСТИННО' : 'ЛОЖНО'}</strong>, то каким будет суждение <span class="formula">${state.sqQuiz.to}</span>?
            </p>
            <div class="row">
              ${[['T', 'Истинно'], ['F', 'Ложно'], ['U', 'Неопределенно']].map(([code, lbl]) => {
                let cls = '';
                if (state.sqQuizResult) {
                  if (code === state.sqQuiz.expected) cls = 'btn-success';
                  else if (code === state.sqQuizResult) cls = 'btn-danger';
                }
                return `<button class="btn btn-sm ${cls}" data-sq-quiz-ans="${code}" ${state.sqQuizResult ? 'disabled' : ''}>${lbl}</button>`;
              }).join('')}
            </div>
            ${state.sqQuizResult ? `
              <div class="explanation-box ${state.sqQuizResult === state.sqQuiz.expected ? 'correct' : 'wrong'}" style="margin-top: 12px; padding: 10px 13px;">
                <strong>${state.sqQuizResult === state.sqQuiz.expected ? 'Верно!' : 'Ошибка.'}</strong> ${state.sqQuiz.note}
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }

  // ---------- LAB 2: SYLLOGISM CHECKER ----------
  const FIGURES = [
    { id: 1, name: 'I фигура', maj: 'M — P', min: 'S — M', rule: 'Большая общая; меньшая утвердительная.', moods: { AAA: 'Barbara', EAE: 'Celarent', AII: 'Darii', EIO: 'Ferio' }, count: 4 },
    { id: 2, name: 'II фигура', maj: 'P — M', min: 'S — M', rule: 'Большая общая; одна посылка отрицательная (закл. всегда отриц.).', moods: { EAE: 'Cesare', AEE: 'Camestres', EIO: 'Festino', AOO: 'Baroco' }, count: 4 },
    { id: 3, name: 'III фигура', maj: 'M — P', min: 'M — S', rule: 'Меньшая утвердительная; заключение всегда частное.', moods: { AAI: 'Darapti', IAI: 'Disamis', AII: 'Datisi', EAO: 'Felapton', OAO: 'Bocardo', EIO: 'Ferison' }, count: 6 },
    { id: 4, name: 'IV фигура', maj: 'P — M', min: 'M — S', rule: 'Искусственная (5 модусов, в ЭУМК дана для сведения).', moods: { AAI: 'Bramantip', AEE: 'Camenes', IAI: 'Dimaris', EAO: 'Fesapo', EIO: 'Fresison' }, count: 5 }
  ];

  const SYL_DRILLS = [
    {
      maj: 'Все рыбы плавают.',
      min: 'Это животное плавает.',
      con: 'Следовательно, это животное – рыба.',
      fig: 2, mood: 'AAA', valid: false,
      explain: 'II фигура (P–M / S–M), модус AAA. НЕПРАВИЛЬНЫЙ! Средний термин «плавает» не распределен ни в одной посылке (оба раза предикат утвердительных суждений), и нарушено правило II фигуры (нет отрицательной посылки).'
    },
    {
      maj: 'Все врачи умеют делать уколы.',
      min: 'Некоторые военные – врачи.',
      con: 'Следовательно, некоторые военные умеют делать уколы.',
      fig: 1, mood: 'AII', valid: true,
      explain: 'I фигура (M–P / S–M), модус AII (Darii). ПРАВИЛЬНЫЙ! Большая общая, меньшая утвердительная, средний термин «врачи» распределен в большей посылке.'
    },
    {
      maj: 'Все металлы проводят электричество.',
      min: 'Данное вещество не проводит электричество.',
      con: 'Следовательно, данное вещество не является металлом.',
      fig: 2, mood: 'AEE', valid: true,
      explain: 'II фигура (P–M / S–M), модус AEE (Camestres). ПРАВИЛЬНЫЙ! Большая общая, одна посылка отрицательная, заключение отрицательное.'
    },
    {
      maj: 'Некоторые химики умеют плавать.',
      min: 'Некоторые химики – женщины.',
      con: 'Следовательно, некоторые женщины умеют плавать.',
      fig: 3, mood: 'III', valid: false,
      explain: 'III фигура (M–P / M–S), модус III. НЕПРАВИЛЬНЫЙ! Нарушены сразу два правила: из двух частных посылок вывод не следует, и средний термин «химики» нигде не распределен.'
    },
    {
      maj: 'Люди с высшим образованием не являются неучами.',
      min: 'Василий не имеет высшего образования.',
      con: 'Следовательно, Василий – неуч.',
      fig: 1, mood: 'EEA', valid: false,
      explain: 'I фигура (M–P / S–M), модус EEA. НЕПРАВИЛЬНЫЙ! Нарушено правило посылок: из двух отрицательных посылок заключение не следует (и нарушено правило I фигуры: меньшая посылка должна быть утвердительной).'
    },
    {
      maj: 'Все студенты – учащиеся.',
      min: 'Некоторые студенты – спортсмены.',
      con: 'Следовательно, некоторые спортсмены – учащиеся.',
      fig: 3, mood: 'AII', valid: true,
      explain: 'III фигура (M–P / M–S), модус AII (Datisi). ПРАВИЛЬНЫЙ! Меньшая посылка утвердительная, заключение частное, средний термин «студенты» распределен в большей посылке.'
    }
  ];

  function isSubjDist(t) { return t === 'A' || t === 'E'; }
  function isPredDist(t) { return t === 'E' || t === 'O'; }
  function isNeg(t) { return t === 'E' || t === 'O'; }
  function isPart(t) { return t === 'I' || t === 'O'; }

  function checkSyllogism(fig, maj, min, con) {
    const errors = [];
    // Determine distribution of M, P, S in premises
    let mDist = false, pDistPrem = false, sDistPrem = false;
    if (fig === 1) { // M-P, S-M
      mDist = isSubjDist(maj) || isPredDist(min);
      pDistPrem = isPredDist(maj);
      sDistPrem = isSubjDist(min);
    } else if (fig === 2) { // P-M, S-M
      mDist = isPredDist(maj) || isPredDist(min);
      pDistPrem = isSubjDist(maj);
      sDistPrem = isSubjDist(min);
    } else if (fig === 3) { // M-P, M-S
      mDist = isSubjDist(maj) || isSubjDist(min);
      pDistPrem = isPredDist(maj);
      sDistPrem = isPredDist(min);
    } else { // P-M, M-S
      mDist = isPredDist(maj) || isSubjDist(min);
      pDistPrem = isSubjDist(maj);
      sDistPrem = isPredDist(min);
    }

    const sDistCon = isSubjDist(con);
    const pDistCon = isPredDist(con);

    if (!mDist) errors.push('Нарушено правило терминов №2: средний термин M не распределен ни в одной посылке.');
    if (sDistCon && !sDistPrem) errors.push('Нарушено правило терминов №3: незаконное расширение меньшего термина S (не распределен в посылке, но распределен в заключении).');
    if (pDistCon && !pDistPrem) errors.push('Нарушено правило терминов №3: незаконное расширение большего термина P (не распределен в посылке, но распределен в заключении).');

    if (isNeg(maj) && isNeg(min)) errors.push('Нарушено правило посылок №1: из двух отрицательных посылок вывод не следует.');
    if ((isNeg(maj) || isNeg(min)) && !isNeg(con)) errors.push('Нарушено правило посылок №2: при отрицательной посылке заключение обязано быть отрицательным.');
    if (!isNeg(maj) && !isNeg(min) && isNeg(con)) errors.push('Из двух утвердительных посылок нельзя получить отрицательное заключение.');
    if (isPart(maj) && isPart(min)) errors.push('Нарушено правило посылок №3: из двух частных посылок вывод не следует.');
    if ((isPart(maj) || isPart(min)) && !isPart(con)) errors.push('Нарушено правило посылок №4: при частной посылке заключение обязано быть частным.');

    // Check figure-specific classic rules
    const figObj = FIGURES[fig - 1];
    const moodCode = `${maj}${min}${con}`;
    const classicName = figObj.moods[moodCode];
    const isWeakened = errors.length === 0 && !classicName;
    if (isWeakened) {
      errors.push(`Ослабленный модус: по правилам можно сделать более сильное (общее) заключение, поэтому ${moodCode} не входит в канонический список 19 правильных модусов ЭУМК.`);
    }

    return {
      valid: errors.length === 0 && Boolean(classicName),
      classicName,
      errors,
      moodCode
    };
  }

  function renderSyllogismLab() {
    const figObj = FIGURES[state.sylFig - 1];
    const check = checkSyllogism(state.sylFig, state.sylMaj, state.sylMin, state.sylCon);
    const drill = SYL_DRILLS[state.sylDrillIdx];

    return `
      <div class="stack">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Конструктор и Проверщик Силлогизмов (Фигуры I–IV и 19 модусов)</h3>
              <p class="card-desc">Выбери фигуру и собери любой модус — движок проверит все 7 общих правил и правила фигур.</p>
            </div>
            <span class="tag accent mono">Код модусов: I(4) · II(4) · III(6) · IV(5)</span>
          </div>

          <div class="fig-selector">
            ${FIGURES.map(f => `
              <button class="fig-card ${state.sylFig === f.id ? 'active' : ''}" data-syl-fig="${f.id}">
                <div style="font-weight: 700; font-size: 13.5px;">${f.name}</div>
                <div class="fig-schema">
                  <div>${f.maj.replace('M', '<span class="fig-m">M</span>')}</div>
                  <div>${f.min.replace('M', '<span class="fig-m">M</span>')}</div>
                  <div style="border-top: 1px solid var(--border-strong); margin-top: 3px; padding-top: 2px;">S — P</div>
                </div>
                <span class="tag">${f.count} модусов</span>
              </button>
            `).join('')}
          </div>

          <div class="lab-grid-2">
            <div>
              <div class="callout accent" style="margin-bottom: 14px;">
                <div class="callout-title">Правила ${figObj.name}:</div>
                <div>${figObj.rule}</div>
                <div class="mood-pills">
                  <span style="font-size: 12px; color: var(--ink-secondary); align-self: center;">Правильные модусы:</span>
                  ${Object.entries(figObj.moods).map(([m, lat]) => `
                    <button class="mood-pill ${check.moodCode === m ? 'active' : ''}" data-syl-preset="${m}" title="${lat}">${m} <span style="opacity:0.75; font-weight:500;">(${lat})</span></button>
                  `).join('')}
                </div>
              </div>

              <div class="stack" style="gap: 10px;">
                <div class="syl-premise-row">
                  <div><strong>Большая посылка</strong> <span class="mono" style="color: var(--ink-muted)">(${figObj.maj})</span></div>
                  <div class="syl-btn-group">
                    ${['A', 'E', 'I', 'O'].map(t => `<button class="btn btn-sm ${state.sylMaj === t ? 'btn-primary' : ''}" data-syl-maj="${t}">${t}</button>`).join('')}
                  </div>
                </div>
                <div class="syl-premise-row">
                  <div><strong>Меньшая посылка</strong> <span class="mono" style="color: var(--ink-muted)">(${figObj.min})</span></div>
                  <div class="syl-btn-group">
                    ${['A', 'E', 'I', 'O'].map(t => `<button class="btn btn-sm ${state.sylMin === t ? 'btn-primary' : ''}" data-syl-min="${t}">${t}</button>`).join('')}
                  </div>
                </div>
                <div class="syl-premise-row">
                  <div><strong>Заключение</strong> <span class="mono" style="color: var(--ink-muted)">(S — P)</span></div>
                  <div class="syl-btn-group">
                    ${['A', 'E', 'I', 'O'].map(t => `<button class="btn btn-sm ${state.sylCon === t ? 'btn-primary' : ''}" data-syl-con="${t}">${t}</button>`).join('')}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div class="callout ${check.valid ? 'success' : 'danger'}" style="height: 100%;">
                <div class="row" style="justify-content: space-between; margin-bottom: 10px;">
                  <strong class="mono" style="font-size: 18px;">${figObj.name} · ${check.moodCode}</strong>
                  <span class="tag ${check.valid ? 'success' : 'danger'}">${check.valid ? 'ПРАВИЛЬНЫЙ МОДУС' : 'НЕПРАВИЛЬНЫЙ'}</span>
                </div>
                ${check.valid ? `
                  <p style="margin: 0 0 8px;">Латинское имя: <strong>${check.classicName}</strong>.</p>
                  <p style="margin: 0; font-size: 13.5px;">Все 7 общих правил простого категорического силлогизма и особые правила ${figObj.name} полностью соблюдены!</p>
                  ${check.moodCode === 'EIO' ? `<p style="margin-top: 8px; font-weight: 700;">${symIcon('starFilled', 14)} Запомни для теста: EIO — единственный модус, правильный во ВСЕХ 4 фигурах!</p>` : ''}
                  ${check.moodCode === 'AAA' ? `<p style="margin-top: 8px; font-weight: 700;">${symIcon('starFilled', 14)} Запомни для теста: AAA возможен ТОЛЬКО в I фигуре!</p>` : ''}
                  ${check.moodCode === 'AOO' ? `<p style="margin-top: 8px; font-weight: 700;">${symIcon('starFilled', 14)} Запомни для теста: AOO возможен ТОЛЬКО во II фигуре!</p>` : ''}
                ` : `
                  <ul style="margin: 0; padding-left: 18px;">
                    ${check.errors.map(e => `<li style="margin-bottom: 6px;">${e}</li>`).join('')}
                  </ul>
                `}
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">${symIcon('practice', 15)} Тренажер из методички Варич (${state.sylDrillIdx + 1}/${SYL_DRILLS.length})</h3>
              <p class="card-desc">Определи, правильный ли силлогизм:</p>
            </div>
            <div class="row">
              <button class="btn btn-sm" id="sylDrillPrev">←</button>
              <button class="btn btn-sm" id="sylDrillNext">→</button>
            </div>
          </div>
          <div class="callout" style="margin-bottom: 14px; font-size: 15px;">
            <div>1. ${drill.maj}</div>
            <div>2. ${drill.min}</div>
            <div style="border-top: 1px solid var(--border-strong); margin-top: 8px; padding-top: 8px; font-weight: 700;">∴ ${drill.con}</div>
          </div>
          <div class="row">
            <button class="btn ${state.sylDrillAns === true ? (drill.valid ? 'btn-success' : 'btn-danger') : ''}" data-syl-drill="true" ${state.sylDrillAns !== null ? 'disabled' : ''}>Правильный</button>
            <button class="btn ${state.sylDrillAns === false ? (!drill.valid ? 'btn-success' : 'btn-danger') : ''}" data-syl-drill="false" ${state.sylDrillAns !== null ? 'disabled' : ''}>Неправильный</button>
          </div>
          ${state.sylDrillAns !== null ? `
            <div class="explanation-box ${state.sylDrillAns === drill.valid ? 'correct' : 'wrong'}">
              <strong>${state.sylDrillAns === drill.valid ? 'Точно!' : 'Промах!'}</strong> ${drill.explain}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // ---------- LAB 3: DISTRIBUTION (СО-ПО) & IMMEDIATE INFERENCES ----------
  const DIST_INFO = {
    A: {
      name: 'Общеутвердительное (A)',
      schema: 'Все S суть P',
      ex: 'Все киты – млекопитающие',
      s: true, p: false,
      obv: 'Ни один кит не является немлекопитающим (E: Ни один S не есть не-P)',
      conv: 'Некоторые млекопитающие – киты (I: Некоторые P суть S — с ограничением!)',
      contra: 'Ни одно немлекопитающее не является китом (E: Ни одно не-P не есть S)'
    },
    E: {
      name: 'Общеотрицательное (E)',
      schema: 'Ни один S не есть P',
      ex: 'Ни один паук не является насекомым',
      s: true, p: true,
      obv: 'Все пауки – ненасекомые (A: Все S суть не-P)',
      conv: 'Ни одно насекомое не является пауком (E: Ни один P не есть S)',
      contra: 'Некоторые ненасекомые – пауки (I: Некоторые не-P суть S)'
    },
    I: {
      name: 'Частноутвердительное (I)',
      schema: 'Некоторые S суть P',
      ex: 'Некоторые студенты – любители кофе',
      s: false, p: false,
      obv: 'Некоторые студенты не являются нелюбителями кофе (O: Некоторые S не суть не-P)',
      conv: 'Некоторые любители кофе – студенты (I: Некоторые P суть S)',
      contra: null
    },
    O: {
      name: 'Частноотрицательное (O)',
      schema: 'Некоторые S не суть P',
      ex: 'Некоторые студенты не являются спортсменами',
      s: false, p: true,
      obv: 'Некоторые студенты – неспортсмены (I: Некоторые S суть не-P)',
      conv: null,
      contra: 'Некоторые неспортсмены – студенты (I: Некоторые не-P суть S)'
    }
  };

  const DIST_QUIZ = [
    { text: '«Многие люди любят кофе»', type: 'I', ans: 'S−, P−', explain: '«Многие» → частное, связка утвердительная → I. В I оба термина НЕ распределены.' },
    { text: '«Ни один паук не является насекомым»', type: 'E', ans: 'S+, P+', explain: 'Общеотрицательное суждение E. По правилу СО–ПО распределены ОБА термина (S+, P+).' },
    { text: '«Не все металлы тонут в воде»', type: 'O', ans: 'S−, P+', explain: '«Не все» = «Некоторые не…» → суждение O! Субъект не распределен, предикат распределен (S−, P+).' },
    { text: '«Имена собственные пишутся с большой буквы»', type: 'A', ans: 'S+, P−', explain: 'Общеутвердительное суждение A (не определение). Субъект распределен, предикат нет (S+, P−).' },
    { text: '«Студент – учащийся высшего учебного заведения» (определение!)', type: 'A (опр.)', ans: 'S+, P+', explain: 'ИСКЛЮЧЕНИЕ ИЗ ЭУМК (с. 24)! Это соразмерное определение (S ≡ P), поэтому распределены ОБА термина!' },
    { text: '«Есть такие рыбы, которые не мечут икру»', type: 'O', ans: 'S−, P+', explain: 'Частноотрицательное суждение O: «Некоторые рыбы не мечут икру» → S−, P+.' }
  ];

  function renderDistSVG(type, isDef) {
    if (type === 'A' && isDef) {
      return `<svg viewBox="0 0 260 150" width="240"><circle cx="130" cy="75" r="55" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/><text x="130" y="80" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--accent)">S+ = P+</text></svg>`;
    }
    if (type === 'A') {
      return `<svg viewBox="0 0 260 150" width="240"><circle cx="130" cy="75" r="62" fill="var(--bg-subtle)" stroke="var(--ink-muted)" stroke-width="2" stroke-dasharray="5,3"/><circle cx="130" cy="86" r="34" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/><text x="130" y="34" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--ink-secondary)">P-</text><text x="130" y="91" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--accent)">S+</text></svg>`;
    }
    if (type === 'E') {
      return `<svg viewBox="0 0 260 150" width="240"><circle cx="72" cy="75" r="46" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/><circle cx="188" cy="75" r="46" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="2.5"/><text x="72" y="80" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--accent)">S+</text><text x="188" y="80" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--danger)">P+</text></svg>`;
    }
    if (type === 'I') {
      return `<svg viewBox="0 0 260 150" width="240"><circle cx="96" cy="75" r="48" fill="var(--accent-soft)" stroke="var(--ink-muted)" stroke-width="2" stroke-dasharray="5,3"/><circle cx="164" cy="75" r="48" fill="var(--info-soft)" stroke="var(--ink-muted)" stroke-width="2" stroke-dasharray="5,3" fill-opacity="0.6"/><text x="76" y="80" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--ink)">S-</text><text x="184" y="80" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--ink)">P-</text></svg>`;
    }
    return `<svg viewBox="0 0 260 150" width="240"><circle cx="96" cy="75" r="48" fill="var(--bg-subtle)" stroke="var(--ink-muted)" stroke-width="2" stroke-dasharray="5,3"/><circle cx="164" cy="75" r="48" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="2.5" fill-opacity="0.7"/><text x="74" y="80" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--ink)">S-</text><text x="184" y="80" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--danger)">P+</text></svg>`;
  }

  function renderDistLab() {
    const info = DIST_INFO[state.distType];
    const pDist = state.distType === 'A' && state.distIsDef ? true : info.p;
    const dq = DIST_QUIZ[state.distQuizIdx];

    return `
      <div class="stack">
        <div class="lab-grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Правило СО–ПО и Круги Эйлера</h3>
                <p class="card-desc"><strong>С</strong>убъект в <strong>О</strong>бщих (A, E) · <strong>П</strong>редикат в <strong>О</strong>трицательных (E, O)</p>
              </div>
            </div>
            <div class="row" style="margin-bottom: 14px;">
              ${['A', 'E', 'I', 'O'].map(t => `<button class="btn btn-sm ${state.distType === t ? 'btn-primary' : ''}" data-dist-type="${t}">${t}</button>`).join('')}
              ${state.distType === 'A' ? `
                <label class="row" style="font-size: 13px; cursor: pointer; margin-left: 8px;">
                  <input type="checkbox" id="distDefToggle" ${state.distIsDef ? 'checked' : ''} />
                  Определение (S ≡ P)
                </label>
              ` : ''}
            </div>
            <div style="text-align: center; padding: 8px 0;">
              ${renderDistSVG(state.distType, state.distIsDef)}
            </div>
            <div class="callout" style="margin-top: 8px;">
              <strong>${info.name}:</strong> «${info.ex}»<br>
              <div class="row" style="margin-top: 8px;">
                <span class="tag ${info.s ? 'success' : 'warning'}">Субъект S: ${info.s ? 'РАСПРЕДЕЛЕН (+)' : 'НЕ распределен (−)'}</span>
                <span class="tag ${pDist ? 'success' : 'warning'}">Предикат P: ${pDist ? 'РАСПРЕДЕЛЕН (+)' : 'НЕ распределен (−)'}</span>
              </div>
            </div>
          </div>

          <div class="card">
            <h3 class="card-title" style="margin-bottom: 12px;">Непосредственные умозаключения для ${state.distType}</h3>
            <div class="stack" style="gap: 10px;">
              <div class="callout accent">
                <div class="callout-title">1. Превращение (обверсия): меняем связку + P → не-P</div>
                <div>${info.obv}</div>
              </div>
              <div class="callout ${info.conv ? 'success' : 'danger'}">
                <div class="callout-title">2. Обращение (конверсия): меняем S и P местами</div>
                <div>${info.conv || '<strong>НЕ ОБРАЩАЕТСЯ!</strong> Частноотрицательное суждение O нельзя обратить (ЭУМК, с. 33).'}</div>
              </div>
              <div class="callout ${info.contra ? 'success' : 'danger'}">
                <div class="callout-title">3. Противопоставление предикату (= превращение + обращение)</div>
                <div>${info.contra || '<strong>НЕ ПРЕОБРАЗУЕТСЯ!</strong> Превращение I дает O, а O не обращается (ЭУМК, с. 34).'}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${symIcon('plan', 15)} Тренажер распределенности из методички (${state.distQuizIdx + 1}/${DIST_QUIZ.length})</h3>
            <div class="row">
              <button class="btn btn-sm" id="distPrev">←</button>
              <button class="btn btn-sm" id="distNext">→</button>
            </div>
          </div>
          <p style="font-size: 16.5px; font-weight: 700; margin: 4px 0 14px;">${dq.text}</p>
          <div class="row">
            ${['S+, P−', 'S+, P+', 'S−, P−', 'S−, P+'].map(opt => {
              let cls = '';
              if (state.distQuizAns) {
                if (opt === dq.ans) cls = 'btn-success';
                else if (opt === state.distQuizAns) cls = 'btn-danger';
              }
              return `<button class="btn btn-sm mono ${cls}" data-dist-ans="${opt}" ${state.distQuizAns ? 'disabled' : ''}>${opt}</button>`;
            }).join('')}
          </div>
          ${state.distQuizAns ? `
            <div class="explanation-box ${state.distQuizAns === dq.ans ? 'correct' : 'wrong'}">
              <strong>${state.distQuizAns === dq.ans ? 'Верно!' : 'Ошибка!'}</strong> ${dq.explain}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // ---------- LAB 4: TRUTH TABLES & EUMK EX 25 ----------
  const TT_PAIRS = [
    { label: '1) A → B  и  A ∨ ¬B', f1Name: 'A → B', f2Name: 'A ∨ ¬B', f1: (a, b) => !a || b, f2: (a, b) => a || !b },
    { label: '2) A ∧ B  и  A ∨ B', f1Name: 'A ∧ B', f2Name: 'A ∨ B', f1: (a, b) => a && b, f2: (a, b) => a || b },
    { label: '3) ¬(A ∧ B)  и  ¬A ∧ ¬B', f1Name: '¬(A ∧ B)', f2Name: '¬A ∧ ¬B', f1: (a, b) => !(a && b), f2: (a, b) => !a && !b },
    { label: '4) A → B  и  B → A', f1Name: 'A → B', f2Name: 'B → A', f1: (a, b) => !a || b, f2: (a, b) => !b || a },
    { label: '5) A ∨ B  и  A ↔ B', f1Name: 'A ∨ B', f2Name: 'A ↔ B', f1: (a, b) => a || b, f2: (a, b) => a === b }
  ];

  function analyzeRelation(f1, f2) {
    const combos = [[true, true], [true, false], [false, true], [false, false]];
    const rows = combos.map(([a, b]) => [a, b, f1(a, b), f2(a, b)]);
    const allEqual = rows.every(r => r[2] === r[3]);
    const allDiff = rows.every(r => r[2] !== r[3]);
    const bothTrue = rows.some(r => r[2] && r[3]);
    const bothFalse = rows.some(r => !r[2] && !r[3]);
    const f1ImpliesF2 = rows.every(r => !r[2] || r[3]);
    const f2ImpliesF1 = rows.every(r => !r[3] || r[2]);

    let rel = 'Независимость (пересечение)';
    if (allEqual) rel = 'Эквивалентность (значения всегда совпадают)';
    else if (allDiff) rel = 'Противоречие (значения всегда противоположны)';
    else if (f1ImpliesF2) rel = 'Подчинение (1-е подчиняет 2-е: при истинности 1-го 2-е всегда истинно)';
    else if (f2ImpliesF1) rel = 'Подчинение (2-е подчиняет 1-е: при истинности 2-го 1-е всегда истинно)';
    else if (!bothTrue && bothFalse) rel = 'Противоположность / контрарность (не бывают оба И, но бывают оба Л)';
    else if (bothTrue && !bothFalse) rel = 'Частичная совместимость / подпротивность (бывают оба И, но не бывают оба Л)';

    return { rows, rel };
  }

  function renderTruthLab() {
    const p = state.ttP, q = state.ttQ;
    const fmt = v => v ? 'И' : 'Л';
    const cls = v => v ? 'val-t' : 'val-f';
    const pair = TT_PAIRS[state.ttPairIdx];
    const comp = analyzeRelation(pair.f1, pair.f2);

    return `
      <div class="stack">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Интерактивная Матрица 5 Связок</h3>
              <p class="card-desc">Переключай значения p и q, чтобы наглядно увидеть, как работает каждая логическая операция.</p>
            </div>
            <div class="row">
              <button class="btn btn-sm ${p ? 'btn-success' : 'btn-danger'}" id="ttToggleP">p = ${p ? 'ИСТИНА' : 'ЛОЖЬ'}</button>
              <button class="btn btn-sm ${q ? 'btn-success' : 'btn-danger'}" id="ttToggleQ">q = ${q ? 'ИСТИНА' : 'ЛОЖЬ'}</button>
            </div>
          </div>

          <div class="table-wrap">
            <table class="logic-table">
              <tr>
                <th>p</th><th>q</th>
                <th>p ∧ q<br><small>конъюнкция</small></th>
                <th>p ∨ q<br><small>слабая диз.</small></th>
                <th>p ∨̲ q<br><small>строгая диз.</small></th>
                <th>p → q<br><small>импликация</small></th>
                <th>p ↔ q<br><small>эквиваленция</small></th>
              </tr>
              ${[[true, true], [true, false], [false, true], [false, false]].map(([a, b]) => {
                const active = a === p && b === q;
                return `
                  <tr style="${active ? 'outline: 2.5px solid var(--accent); font-weight: 700;' : 'opacity: 0.72;'}">
                    <td class="${cls(a)}">${fmt(a)}</td>
                    <td class="${cls(b)}">${fmt(b)}</td>
                    <td class="${cls(a && b)}">${fmt(a && b)}</td>
                    <td class="${cls(a || b)}">${fmt(a || b)}</td>
                    <td class="${cls(a !== b)}">${fmt(a !== b)}</td>
                    <td class="${cls(!a || b)}">${fmt(!a || b)}</td>
                    <td class="${cls(a === b)}">${fmt(a === b)}</td>
                  </tr>
                `;
              }).join('')}
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header" style="margin-bottom: 10px;">
            <div>
              <h3 class="card-title">Сравнение сложных суждений (Задание №25 ЭУМК)</h3>
              <p class="card-desc">Выбери пару формул из практикума ЭУМК (с. 55) — система построит таблицу и определит логическое отношение.</p>
            </div>
          </div>
          <div class="pair-pills">
            ${TT_PAIRS.map((x, i) => `<button class="btn btn-sm mono ${i === state.ttPairIdx ? 'btn-primary' : ''}" data-tt-pair="${i}">${x.label}</button>`).join('')}
          </div>
          <div class="lab-grid-2">
            <div class="table-wrap" style="margin: 0;"><table class="logic-table">
              <tr><th>A</th><th>B</th><th class="mono">${pair.f1Name}</th><th class="mono">${pair.f2Name}</th></tr>
              ${comp.rows.map(r => `
                <tr>
                  <td class="${cls(r[0])}">${fmt(r[0])}</td>
                  <td class="${cls(r[1])}">${fmt(r[1])}</td>
                  <td class="${cls(r[2])}">${fmt(r[2])}</td>
                  <td class="${cls(r[3])}">${fmt(r[3])}</td>
                </tr>
              `).join('')}
            </table></div>
            <div class="callout accent">
              <div class="callout-title">Результат анализа таблицы:</div>
              <p style="font-size: 15px; font-weight: 700; margin: 6px 0;">${comp.rel}</p>
              <p style="font-size: 13px; color: var(--ink-secondary); margin: 0;">
                Подсказка: сравнивай столбцы построчно — ищи, есть ли строки «И–И» (совместимость) и строки «Л–Л» (возможна ли совместная ложность).
              </p>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- LAB 5: EULER CIRCLES ----------
  const EULER_TYPES = [
    {
      id: 'identity', group: 'Совместимые', name: 'Тождество (равнозначность)',
      desc: 'Объемы полностью совпадают (A ≡ B). Пример: «ромб» и «равносторонний четырехугольник»; «Минск» и «столица Беларуси».',
      svg: `<svg viewBox="0 0 220 130" width="210"><circle cx="110" cy="65" r="48" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/><text x="110" y="70" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" fill="var(--accent)">A = B</text></svg>`
    },
    {
      id: 'intersection', group: 'Совместимые', name: 'Пересечение (перекрещивание)',
      desc: 'Объемы совпадают частично. Пример: «студент» и «книголюб»; «храм» и «памятник архитектуры»; «турист» и «житель Европы».',
      svg: `<svg viewBox="0 0 220 130" width="210"><circle cx="84" cy="65" r="44" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/><circle cx="136" cy="65" r="44" fill="var(--info-soft)" stroke="var(--info)" stroke-width="2.5" fill-opacity="0.65"/><text x="64" y="70" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" fill="var(--accent)">A</text><text x="156" y="70" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" fill="var(--info)">B</text></svg>`
    },
    {
      id: 'subordination', group: 'Совместимые', name: 'Подчинение (субординация)',
      desc: 'Объем вида (A) полностью входит в объем рода (B). Пример: «сосна» ⊂ «дерево»; «столица» ⊂ «город».',
      svg: `<svg viewBox="0 0 220 130" width="210"><circle cx="110" cy="65" r="54" fill="var(--bg-subtle)" stroke="var(--ink-secondary)" stroke-width="2"/><circle cx="110" cy="76" r="28" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/><text x="110" y="30" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" fill="var(--ink-secondary)">B (род)</text><text x="110" y="81" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" fill="var(--accent)">A (вид)</text></svg>`
    },
    {
      id: 'coordination', group: 'Несовместимые', name: 'Соподчинение (координация)',
      desc: 'Два несовместимых вида внутри одного общего рода C. Пример: «заяц» и «мышь» (в «млекопитающем»); «банкнота» и «монета».',
      svg: `<svg viewBox="0 0 220 130" width="210"><circle cx="110" cy="65" r="58" fill="var(--bg-subtle)" stroke="var(--ink-muted)" stroke-width="1.8" stroke-dasharray="5,3"/><circle cx="80" cy="72" r="24" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.2"/><circle cx="140" cy="72" r="24" fill="var(--info-soft)" stroke="var(--info)" stroke-width="2.2"/><text x="110" y="25" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink-muted)">Род C</text><text x="80" y="77" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" fill="var(--accent)">A</text><text x="140" y="77" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" fill="var(--info)">B</text></svg>`
    },
    {
      id: 'contradiction', group: 'Несовместимые', name: 'Противоречие (контрадикторность)',
      desc: 'A и не-A полностью делят род надвое — третьего не дано! Пример: «белый» и «небелый» (в тестах также «приятный» и «неприятный»).',
      svg: `<svg viewBox="0 0 220 130" width="210"><circle cx="110" cy="65" r="52" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="2.2"/><path d="M 110 13 A 52 52 0 0 0 110 117 Z" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.2"/><line x1="110" y1="13" x2="110" y2="117" stroke="var(--ink)" stroke-width="2"/><text x="84" y="70" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" fill="var(--accent)">A</text><text x="136" y="70" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" fill="var(--danger)">не-A</text></svg>`
    },
    {
      id: 'contrariety', group: 'Несовместимые', name: 'Противоположность (контрарность)',
      desc: 'Крайние полюсы внутри рода, между ними есть промежуточное! Пример: «белый» и «черный» (между ними — серый, красный и др.).',
      svg: `<svg viewBox="0 0 220 130" width="210"><circle cx="110" cy="65" r="55" fill="var(--bg-subtle)" stroke="var(--ink-muted)" stroke-width="2"/><path d="M 85 16 A 55 55 0 0 0 85 114 Z" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/><path d="M 135 16 A 55 55 0 0 1 135 114 Z" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="2"/><text x="72" y="70" text-anchor="middle" font-family="JetBrains Mono" font-size="13" font-weight="700" fill="var(--accent)">A</text><text x="110" y="70" text-anchor="middle" font-size="10" fill="var(--ink-muted)">среднее</text><text x="148" y="70" text-anchor="middle" font-family="JetBrains Mono" font-size="13" font-weight="700" fill="var(--danger)">B</text></svg>`
    }
  ];

  const EULER_QUIZ = [
    { pair: '«банкнота» и «монета»', ans: 'coordination', explain: 'Оба понятия входят в общий род «денежный знак», не пересекаясь → соподчинение.' },
    { pair: '«турист» и «житель Европы»', ans: 'intersection', explain: 'Частичное совпадение объемов → пересечение.' },
    { pair: '«храм» и «костел»', ans: 'subordination', explain: 'Всякий костел — храм, но не всякий храм — костел → подчинение.' },
    { pair: '«ромб» и «равносторонний четырехугольник»', ans: 'identity', explain: 'Объемы полностью совпадают → тождество.' },
    { pair: '«белый» и «черный»', ans: 'contrariety', explain: 'Крайние противоположности, есть другие цвета → противоположность.' },
    { pair: '«приятный» и «неприятный» (из Варианта 2!)', ans: 'contradiction', explain: 'Форма A и не-A → в тестах курса это противоречие.' },
    { pair: '«храм» и «памятник архитектуры» (из Варианта 4!)', ans: 'intersection', explain: 'Есть храмы — памятники архитектуры, но есть и новостройки, и светские памятники → пересечение.' },
    { pair: '«заяц» и «мышь» (из Варианта 2!)', ans: 'coordination', explain: 'Два несовместимых вида одного рода «млекопитающее» → соподчинение.' }
  ];

  function renderEulerLab() {
    const cur = EULER_TYPES.find(t => t.id === state.eulerSelected) || EULER_TYPES[0];
    const eq = EULER_QUIZ[state.eulerQuizIdx];

    return `
      <div class="stack">
        <div class="card">
          <h3 class="card-title" style="margin-bottom: 12px;">6 Отношений между понятиями на кругах Эйлера</h3>
          <div class="euler-grid">
            ${EULER_TYPES.map(t => `
              <button class="fig-card ${state.eulerSelected === t.id ? 'active' : ''}" data-euler-sel="${t.id}" style="text-align: left; padding: 11px 12px;">
                <span class="tag ${t.group === 'Совместимые' ? 'success' : 'danger'}" style="margin-bottom: 6px;">${t.group}</span>
                <div style="font-weight: 700; font-size: 13px; line-height: 1.3;">${t.name}</div>
              </button>
            `).join('')}
          </div>
          <div class="lab-grid-2" style="align-items: center;">
            <div style="text-align: center;">${cur.svg}</div>
            <div class="callout accent">
              <div class="callout-title">${cur.name} (${cur.group})</div>
              <p style="margin: 4px 0 0;">${cur.desc}</p>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${symIcon('plan', 15)} Тренажер отношений (${state.eulerQuizIdx + 1}/${EULER_QUIZ.length})</h3>
            <div class="row">
              <button class="btn btn-sm" id="eulerPrev">←</button>
              <button class="btn btn-sm" id="eulerNext">→</button>
            </div>
          </div>
          <p style="font-size: 17px; font-weight: 700; margin: 4px 0 14px;">Определи отношение между понятиями: ${eq.pair}</p>
          <div class="row">
            ${EULER_TYPES.map(t => {
              let cls = '';
              if (state.eulerQuizAns) {
                if (t.id === eq.ans) cls = 'btn-success';
                else if (t.id === state.eulerQuizAns) cls = 'btn-danger';
              }
              return `<button class="btn btn-sm ${cls}" data-euler-ans="${t.id}" ${state.eulerQuizAns ? 'disabled' : ''}>${t.name.split(' (')[0]}</button>`;
            }).join('')}
          </div>
          ${state.eulerQuizAns ? `
            <div class="explanation-box ${state.eulerQuizAns === eq.ans ? 'correct' : 'wrong'}">
              <strong>${state.eulerQuizAns === eq.ans ? 'Верно!' : 'Не совсем!'}</strong> ${eq.explain}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // ---------- MAIN LABS RENDER & BINDING ----------
  function render(container, initialTab) {
    if (initialTab) state.activeLab = initialTab;
    const tabs = [
      { id: 'square', label: '1. Логический квадрат' },
      { id: 'syllogism', label: '2. Силлогизмы (Фигуры и 19 модусов)' },
      { id: 'dist', label: '3. Распределенность (СО–ПО) и Непосредственные' },
      { id: 'truth', label: '4. Таблицы истинности' },
      { id: 'euler', label: '5. Круги Эйлера' }
    ];

    let body = '';
    if (state.activeLab === 'square') body = renderSquareLab();
    else if (state.activeLab === 'syllogism') body = renderSyllogismLab();
    else if (state.activeLab === 'dist') body = renderDistLab();
    else if (state.activeLab === 'truth') body = renderTruthLab();
    else body = renderEulerLab();

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-kicker">Интерактивные тренажеры · Понимание вместо зубрежки</div>
          <h1 class="page-title">5 Лабораторий Логики</h1>
          <p class="page-subtitle">Потрогай руками все сложные механизмы зачета: логический квадрат, фигуры силлогизмов, распределенность СО–ПО, таблицы истинности и круги Эйлера.</p>
        </div>
      </div>
      <div class="tabs">
        ${tabs.map(t => `<button class="tab-btn ${state.activeLab === t.id ? 'active' : ''}" data-lab-tab="${t.id}">${t.label}</button>`).join('')}
      </div>
      <div id="labContent">${body}</div>
    `;

    bindEvents(container);
  }

  function bindEvents(container) {
    container.querySelectorAll('[data-lab-tab]').forEach(btn => {
      btn.onclick = () => render(container, btn.dataset.labTab);
    });

    // Square events
    container.querySelectorAll('[data-sq-type]').forEach(b => b.onclick = () => { state.sqType = b.dataset.sqType; render(container); });
    container.querySelectorAll('[data-sq-node]').forEach(g => g.onclick = () => { state.sqType = g.dataset.sqNode; render(container); });
    container.querySelectorAll('[data-sq-val]').forEach(b => b.onclick = () => { state.sqVal = b.dataset.sqVal; render(container); });
    const sqSel = container.querySelector('#sqExampleSelect');
    if (sqSel) sqSel.onchange = () => { state.sqExampleIdx = Number(sqSel.value); render(container); };
    const sqNext = container.querySelector('#sqNextQuizBtn');
    if (sqNext) sqNext.onclick = () => { genSquareQuiz(); render(container); };
    container.querySelectorAll('[data-sq-quiz-ans]').forEach(b => b.onclick = () => { state.sqQuizResult = b.dataset.sqQuizAns; render(container); });

    // Syllogism events
    container.querySelectorAll('[data-syl-fig]').forEach(b => b.onclick = () => { state.sylFig = Number(b.dataset.sylFig); render(container); });
    container.querySelectorAll('[data-syl-maj]').forEach(b => b.onclick = () => { state.sylMaj = b.dataset.sylMaj; render(container); });
    container.querySelectorAll('[data-syl-min]').forEach(b => b.onclick = () => { state.sylMin = b.dataset.sylMin; render(container); });
    container.querySelectorAll('[data-syl-con]').forEach(b => b.onclick = () => { state.sylCon = b.dataset.sylCon; render(container); });
    container.querySelectorAll('[data-syl-preset]').forEach(b => b.onclick = () => {
      const m = b.dataset.sylPreset;
      state.sylMaj = m[0]; state.sylMin = m[1]; state.sylCon = m[2];
      render(container);
    });
    const sp = container.querySelector('#sylDrillPrev'), sn = container.querySelector('#sylDrillNext');
    if (sp) sp.onclick = () => { state.sylDrillIdx = (state.sylDrillIdx - 1 + SYL_DRILLS.length) % SYL_DRILLS.length; state.sylDrillAns = null; render(container); };
    if (sn) sn.onclick = () => { state.sylDrillIdx = (state.sylDrillIdx + 1) % SYL_DRILLS.length; state.sylDrillAns = null; render(container); };
    container.querySelectorAll('[data-syl-drill]').forEach(b => b.onclick = () => { state.sylDrillAns = b.dataset.sylDrill === 'true'; render(container); });

    // Distribution events
    container.querySelectorAll('[data-dist-type]').forEach(b => b.onclick = () => { state.distType = b.dataset.distType; state.distIsDef = false; render(container); });
    const dt = container.querySelector('#distDefToggle');
    if (dt) dt.onchange = () => { state.distIsDef = dt.checked; render(container); };
    const dp = container.querySelector('#distPrev'), dn = container.querySelector('#distNext');
    if (dp) dp.onclick = () => { state.distQuizIdx = (state.distQuizIdx - 1 + DIST_QUIZ.length) % DIST_QUIZ.length; state.distQuizAns = null; render(container); };
    if (dn) dn.onclick = () => { state.distQuizIdx = (state.distQuizIdx + 1) % DIST_QUIZ.length; state.distQuizAns = null; render(container); };
    container.querySelectorAll('[data-dist-ans]').forEach(b => b.onclick = () => { state.distQuizAns = b.dataset.distAns; render(container); });

    // Truth table events
    const tp = container.querySelector('#ttToggleP'), tq = container.querySelector('#ttToggleQ');
    if (tp) tp.onclick = () => { state.ttP = !state.ttP; render(container); };
    if (tq) tq.onclick = () => { state.ttQ = !state.ttQ; render(container); };
    container.querySelectorAll('[data-tt-pair]').forEach(b => b.onclick = () => { state.ttPairIdx = Number(b.dataset.ttPair); render(container); });

    // Euler events
    container.querySelectorAll('[data-euler-sel]').forEach(b => b.onclick = () => { state.eulerSelected = b.dataset.eulerSel; render(container); });
    const ep = container.querySelector('#eulerPrev'), en = container.querySelector('#eulerNext');
    if (ep) ep.onclick = () => { state.eulerQuizIdx = (state.eulerQuizIdx - 1 + EULER_QUIZ.length) % EULER_QUIZ.length; state.eulerQuizAns = null; render(container); };
    if (en) en.onclick = () => { state.eulerQuizIdx = (state.eulerQuizIdx + 1) % EULER_QUIZ.length; state.eulerQuizAns = null; render(container); };
    container.querySelectorAll('[data-euler-ans]').forEach(b => b.onclick = () => { state.eulerQuizAns = b.dataset.eulerAns; render(container); });
  }

  return { render };
})();
