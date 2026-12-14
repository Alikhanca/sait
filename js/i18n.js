/* CapEdu Valley — языки: русский (исходный), казахский и английский.
   Весь текст игры в коде написан по-русски и обёрнут в _t("…"). Для казахского и английского
   рядом лежат словари lang/kk.js и lang/en.js: ключ — короткий хеш русской строки, значение — перевод.
   {0}, {1}… в строке — вставки (числа, имена). Нет перевода — показывается русский текст.
   Язык хранится в localStorage; после смены языка страница перезагружается. */
(function () {
  const CV = (window.CV = window.CV || {});
  const KEY = 'capedu-valley-lang';
  const LANGS = { ru: 'Русский', kk: 'Қазақша', en: 'English' };
  let lang = 'ru';
  try { const v = localStorage.getItem(KEY); if (LANGS[v]) lang = v; } catch (e) { /* без localStorage — русский */ }

  // тот же хеш, что в tools/i18n.js
  function hash(s) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  let dict = null;
  const cache = new Map();
  window.CV_I18N = d => { dict = d; };
  const fill = (s, a) => s.replace(/\{\{(\d+)\}\}|\{(\d+)\}/g, (m, esc, i) => (esc != null ? '{' + esc + '}' : a[+i] == null ? '' : a[+i]));
  // _t("Русский текст {0}", значение) → строка на выбранном языке
  window._t = function (s) {
    let r = s;
    if (dict) {
      r = cache.get(s);
      if (r === undefined) { r = dict[hash(s)]; if (r == null) r = s; cache.set(s, r); }
    }
    if (arguments.length < 2 && r.indexOf('{') < 0) return r;
    return fill(r, Array.prototype.slice.call(arguments, 1));
  };

  // словарь грузится до всех остальных скриптов — их строки переводятся уже при загрузке
  if (lang !== 'ru') {
    const me = document.currentScript, v = me && (me.src.match(/\?v=([^&]+)/) || [])[1];
    document.write('<script src="lang/' + lang + '.js' + (v ? '?v=' + v : '') + '"><\/script>');
  }
  document.documentElement.lang = lang;

  // тексты в самой index.html: кнопки меню, заголовок страницы
  function translateDOM(root) {
    if (!dict) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (w.nextNode()) nodes.push(w.currentNode);
    for (const n of nodes) {
      const t = n.nodeValue.trim();
      if (t && /[А-Яа-яЁё]/.test(t) && n.parentNode && n.parentNode.nodeName !== 'SCRIPT') { const r = _t(t); if (r !== t) n.nodeValue = n.nodeValue.replace(t, r); }
    }
    root.querySelectorAll && root.querySelectorAll('[title],[placeholder],[aria-label]').forEach(el => {
      for (const a of ['title', 'placeholder', 'aria-label']) { const v = el.getAttribute(a); if (v && /[А-Яа-яЁё]/.test(v)) el.setAttribute(a, _t(v)); }
    });
  }
  document.addEventListener('DOMContentLoaded', () => {
    // переключатель языка в главном меню
    const pick = document.getElementById('lang-pick');
    if (pick) {
      pick.innerHTML = Object.keys(LANGS).map(l => '<button class="btn px' + (l === lang ? ' orange' : '') + '" data-lang="' + l + '" title="' + LANGS[l] + '">' + { ru: 'РУС', kk: 'ҚАЗ', en: 'ENG' }[l] + '</button>').join('');
      pick.querySelectorAll('[data-lang]').forEach(b => { b.onclick = () => set(b.dataset.lang); });
    }
    if (!dict) return;
    document.title = _t(document.title);
    const d = document.querySelector('meta[name=description]'); if (d) d.content = _t(d.content);
    translateDOM(document.body);
  });

  function set(l) {
    if (!LANGS[l] || l === lang) return;
    try { if (CV.state && CV.save) CV.save(); localStorage.setItem(KEY, l); } catch (e) { /* ignore */ }
    location.reload();
  }
  // перевод без подстановки {0}: для кода, который сам подставит значения (например, в Web Worker)
  const raw = s => { if (!dict) return s; const r = dict[hash(s)]; return r == null ? s : r; };
  CV.i18n = { LANGS, get lang() { return lang; }, set, hash, raw };
})();
