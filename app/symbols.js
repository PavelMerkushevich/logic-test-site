/* =========================================================
   VECTOR SYMBOL & ICON ENGINE (100% Mobile / Offline Safe)
   Eliminates [NO GLYPH] boxes on Android/iOS by rendering
   all logical operators and UI icons as crisp inline SVGs.
   ========================================================= */

window.LOGIC_SYM = (function () {
  // Crisp 14x14 vector glyphs for logical & mathematical operators
  const MATH_SVGS = {
    '∨\u0332': { label: 'строгая дизъюнкция', body: '<path d="M2.4 2.2 L7 9.8 L11.6 2.2 M2.4 12.4 H11.6"/>' },
    '∨': { label: 'дизъюнкция', body: '<path d="M2.4 3 L7 11.4 L11.6 3"/>' },
    '∧': { label: 'конъюнкция', body: '<path d="M2.4 11.4 L7 3 L11.6 11.4"/>' },
    '¬': { label: 'отрицание', body: '<path d="M2 6.4 H11.4 V10.6"/>' },
    '→': { label: 'импликация', body: '<path d="M1.6 7 H12.2 M8.8 3.6 L12.2 7 L8.8 10.4"/>' },
    '←': { label: 'влево', body: '<path d="M12.4 7 H1.8 M5.2 3.6 L1.8 7 L5.2 10.4"/>' },
    '↔': { label: 'эквиваленция', body: '<path d="M1.8 7 H12.2 M4.8 4 L1.8 7 L4.8 10 M9.2 4 L12.2 7 L9.2 10"/>' },
    '⇒': { label: 'следовательно', body: '<path d="M1.8 5.4 H10.2 M1.8 8.6 H10.2 M8.4 3.2 L12.2 7 L8.4 10.8"/>' },
    '↑': { label: 'вверх', body: '<path d="M7 12.2 V1.8 M3.6 5.2 L7 1.8 L10.4 5.2"/>' },
    '↓': { label: 'вниз', body: '<path d="M7 1.8 V12.2 M3.6 8.8 L7 12.2 L10.4 8.8"/>' },
    '∀': { label: 'квантор общности', body: '<path d="M2.5 2.2 L7 12 L11.5 2.2 M4.4 6.5 H9.6"/>' },
    '∃': { label: 'квантор существования', body: '<path d="M3 2.5 H10.8 V11.5 H3 M4 7 H10.8"/>' },
    '≠': { label: 'не равно', body: '<path d="M2 5.2 H12 M2 8.8 H12 M10 2.2 L4 11.8"/>' },
    '≡': { label: 'тождественно', body: '<path d="M2 4 H12 M2 7 H12 M2 10 H12"/>' },
    '≤': { label: 'меньше или равно', body: '<path d="M11.2 2.6 L2.8 6.4 L11.2 9.6 M2.8 12 H11.2"/>' },
    '≥': { label: 'больше или равно', body: '<path d="M2.8 2.6 L11.2 6.4 L2.8 9.6 M2.8 12 H11.2"/>' },
    '⊂': { label: 'включается в', body: '<path d="M11.2 3.5 H6.5 A3.5 3.5 0 0 0 6.5 10.5 H11.2"/>' },
    '⊢': { label: 'выводимо', body: '<path d="M3.2 2 V12 M3.2 7 H11.8"/>' },
    '⊬': { label: 'не выводимо', body: '<path d="M3.2 2 V12 M3.2 7 H11.8 M10.5 2.5 L5 11.5"/>' },
    '∴': { label: 'следовательно', body: '<circle cx="7" cy="4" r="1.2" fill="currentColor" stroke="none"/><circle cx="3.8" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="10.2" cy="10" r="1.2" fill="currentColor" stroke="none"/>' },
    '−': { label: 'минус', body: '<path d="M2.6 7 H11.4"/>' }
  };

  const SUBS = { '₁': '1', '₂': '2' };

  // Regex matches ∨̲ FIRST before plain ∨
  const SYMBOL_REGEX = /∨\u0332|[∨∧¬→←↔⇒↑↓∀∃≠≡≤≥⊂⊢⊬∴−₁₂]/g;

  // Crisp 24x24 UI icons (Lucide-style)
  const UI_ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    plan: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    tests: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    labs: '<polygon points="12 2 21 7 21 17 12 22 3 17 3 7 12 2"/><line x1="12" y1="22" x2="12" y2="12"/><line x1="21" y1="7" x2="12" y2="12"/><line x1="3" y1="7" x2="12" y2="12"/>',
    mistakes: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    theory: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    cards: '<rect x="2" y="6" width="16" height="14" rx="2"/><path d="M6 6V4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2"/>',
    practice: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
    timer: '<circle cx="12" cy="13" r="8"/><polyline points="12 9 12 13 15 15"/><line x1="9" y1="2" x2="15" y2="2"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    warn: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    cross: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    starFilled: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
    brain: '<path d="M9.5 2a3.5 3.5 0 0 0-3.5 3.5v1A3 3 0 0 0 4 9.5a3 3 0 0 0 1.2 2.4A3.5 3.5 0 0 0 7.5 18H9v4h6v-4h1.5a3.5 3.5 0 0 0 2.3-6.1A3 3 0 0 0 20 9.5a3 3 0 0 0-2-2.8V5.5A3.5 3.5 0 0 0 14.5 2 3.4 3.4 0 0 0 12 3.1 3.4 3.4 0 0 0 9.5 2z"/>',
    puzzle: '<path d="M19.4 13H17v-2a2 2 0 0 0-2-2h-2V6.6a2.1 2.1 0 1 0-2 0V9H9a2 2 0 0 0-2 2v2H4.6a2.1 2.1 0 1 0 0 2H7v2a2 2 0 0 0 2 2h2v-2.4a2.1 2.1 0 1 1 2 0V19h2a2 2 0 0 0 2-2v-2h2.4a2.1 2.1 0 1 0 0-2z"/>',
    speak: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    sparkle: '<path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2z"/>',
    sync: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'
  };

  function icon(name, size) {
    const body = UI_ICONS[name];
    if (!body) return '';
    const s = size || 16;
    return `<svg class="ui-icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function makeMathNode(token) {
    if (SUBS[token]) {
      const sub = document.createElement('sub');
      sub.className = 'msub';
      sub.textContent = SUBS[token];
      return sub;
    }
    const spec = MATH_SVGS[token];
    if (!spec) return document.createTextNode(token);
    const wrap = document.createElement('span');
    wrap.className = 'msym-wrap';
    wrap.setAttribute('aria-label', spec.label);
    wrap.innerHTML = `<svg class="msym" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${spec.body}</svg>`;
    return wrap;
  }

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'OPTION', 'INPUT', 'TEXTAREA', 'SVG', 'TITLE']);

  function shouldSkip(node) {
    let p = node.parentNode;
    while (p && p.nodeType === 1) {
      if (SKIP_TAGS.has(p.tagName) || p.classList.contains('msym-wrap')) return true;
      p = p.parentNode;
    }
    return false;
  }

  function enhanceTextNode(textNode) {
    const val = textNode.nodeValue;
    if (!val || !SYMBOL_REGEX.test(val)) return;
    SYMBOL_REGEX.lastIndex = 0;

    const frag = document.createDocumentFragment();
    let last = 0;
    let match;
    while ((match = SYMBOL_REGEX.exec(val)) !== null) {
      if (match.index > last) {
        frag.appendChild(document.createTextNode(val.slice(last, match.index)));
      }
      frag.appendChild(makeMathNode(match[0]));
      last = match.index + match[0].length;
    }
    if (last < val.length) {
      frag.appendChild(document.createTextNode(val.slice(last)));
    }
    if (textNode.parentNode) {
      const parent = textNode.parentNode;
      let isFlexOrGrid = false;
      try {
        const disp = window.getComputedStyle ? window.getComputedStyle(parent).display : '';
        isFlexOrGrid = disp.includes('flex') || disp.includes('grid');
      } catch (e) { /* ignore */ }
      if (isFlexOrGrid) {
        const holder = document.createElement('span');
        holder.className = 'msym-text';
        holder.appendChild(frag);
        parent.replaceChild(holder, textNode);
      } else {
        parent.replaceChild(frag, textNode);
      }
    }
  }

  let observing = false;
  let observer = null;

  function enhance(root) {
    if (typeof document === 'undefined' || !root) return;
    const target = root.nodeType === 3 ? root.parentNode : root;
    if (!target) return;

    if (observer && observing) observer.disconnect();
    try {
      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, null);
      const nodes = [];
      let n;
      while ((n = walker.nextNode())) {
        if (!shouldSkip(n) && SYMBOL_REGEX.test(n.nodeValue)) {
          SYMBOL_REGEX.lastIndex = 0;
          nodes.push(n);
        }
      }
      for (const tn of nodes) enhanceTextNode(tn);
    } finally {
      if (observer && observing && document.body) {
        observer.observe(document.body, { childList: true, subtree: true });
      }
    }
  }

  function startObserver() {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined' || !document.body) return;
    enhance(document.body);
    observer = new MutationObserver((mutations) => {
      const toProcess = new Set();
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType === 1 && !node.classList.contains('msym-wrap') && !SKIP_TAGS.has(node.tagName)) {
            toProcess.add(node);
          } else if (node.nodeType === 3 && node.parentNode && !shouldSkip(node)) {
            toProcess.add(node.parentNode);
          }
        }
      }
      if (toProcess.size > 0) {
        observer.disconnect();
        try {
          for (const el of toProcess) {
            if (document.body.contains(el)) enhance(el);
          }
        } finally {
          observer.observe(document.body, { childList: true, subtree: true });
        }
      }
    });
    observing = true;
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', startObserver);
  }

  return { icon, enhance };
})();
