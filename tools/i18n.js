// Переводы CapEdu Valley.
//   node tools/i18n.js wrap      — обернуть русские строки в js/*.js в _t("…") (один раз; повторный запуск ничего не меняет)
//   node tools/i18n.js extract   — собрать все строки _t("…") и тексты index.html в lang/ru.json, а для каждого языка
//                                   положить в lang/todo/<язык>.txt строки, у которых ещё нет перевода
//   node tools/i18n.js merge <язык> <файл>  — принять переводы вида «номер<TAB>текст» (номера из todo-файла)
//   node tools/i18n.js build     — из lang/<язык>.json сделать lang/<язык>.js, который грузит игра
// Ключ перевода — сама русская строка; {0}, {1}… — вставки (числа, имена), их порядок в переводе можно менять.
const fs = require('fs');
const path = require('path');
const acorn = require('acorn');
const MagicString = require('magic-string');

const ROOT = path.resolve(__dirname, '..');
const JS = path.join(ROOT, 'js');
const LANG = path.join(ROOT, 'lang');
const LANGS = ['en', 'kk'];
const SKIP = new Set(['config.js', 'i18n.js']);
const CYR = /[А-Яа-яЁё]/;
const INLINE = /^<\/?(b|i|em|strong|code|br|kbd|small|u|sub|sup)\s*\/?>/i;

const files = () => fs.readdirSync(JS).filter(f => f.endsWith('.js') && !SKIP.has(f)).sort();
const parse = src => acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', ranges: true });

function children(n) {
  const out = [];
  for (const k in n) {
    if (k === 'type' || k === 'start' || k === 'end' || k === 'range' || k === 'loc') continue;
    const v = n[k];
    if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && out.push(x));
    else if (v && typeof v.type === 'string') out.push(v);
  }
  return out;
}
const isStr = n => n.type === 'Literal' && typeof n.value === 'string';
const isPlus = n => n && n.type === 'BinaryExpression' && n.operator === '+';
const flat = n => (isPlus(n) ? flat(n.left).concat([n.right]) : [n]);
const tplEsc = s => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

/* ---------- wrap: из частей (текст и выражения) собрать код с _t() ---------- */
// items: [{t:'текст'} | {e:'исходник выражения'}]. Текст вне тегов (и внутри кавычек атрибутов) с кириллицей
// превращается в _t("формат", выр0, выр1…). Теги разметки остаются как есть, простые (<b>, <br>…) входят в текст.
function gen(items) {
  const out = []; // [{raw:'…'} | {run:[items]}]
  let run = null, state = 'text', q = '';
  const flush = () => { if (run && run.length) out.push({ run }); run = null; };
  const add = it => { (run = run || []).push(it); };
  const raw = s => { const l = out[out.length - 1]; if (l && l.raw != null) l.raw += s; else out.push({ raw: s }); };
  for (const it of items) {
    if (it.e != null) {
      if (state === 'tag') { flush(); out.push({ rawE: it.e }); } else add(it);
      continue;
    }
    const s = it.t;
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (state === 'text') {
        if (c === '<' && /[a-zA-Z\/!]/.test(s[i + 1] || '')) {
          const m = s.slice(i).match(INLINE);
          // простой тег входит в текст; закрывающий — только если его открывающий в этом же куске
          const opened = () => m[0][1] !== '/' || (run || []).map(p => p.t || '').join('').includes('<' + m[1].toLowerCase() + '>');
          if (m && opened()) { add({ t: m[0] }); i += m[0].length; continue; }
          flush(); state = 'tag'; raw(c); i++; continue;
        }
        add({ t: c }); i++;
      } else if (state === 'tag') {
        if (c === '>') { state = 'text'; raw(c); i++; continue; }
        if (c === '"' || c === "'") { state = 'attr'; q = c; raw(c); i++; continue; }
        raw(c); i++;
      } else { // внутри кавычек атрибута
        if (c === q) { flush(); state = 'tag'; raw(c); i++; continue; }
        add({ t: c }); i++;
      }
    }
  }
  flush();
  // склеиваем соседние символы текста
  const runs = out.map(o => {
    if (!o.run) return o;
    const parts = [];
    for (const it of o.run) {
      const l = parts[parts.length - 1];
      if (it.t != null && l && l.t != null) l.t += it.t; else parts.push(Object.assign({}, it));
    }
    return { run: parts };
  });
  const hasCyr = r => r.run.some(p => p.t != null && CYR.test(p.t));
  const fmtOf = parts => { const args = []; let f = ''; for (const p of parts) { if (p.t != null) f += p.t.replace(/\{(\d+)\}/g, '{{$1}}'); else { f += '{' + args.length + '}'; args.push(p.e); } } return { f, args }; };
  const call = parts => { const { f, args } = fmtOf(parts); return '_t(' + JSON.stringify(f) + args.map(a => ', ' + a).join('') + ')'; };
  // вся строка — один кусок текста без тегов: просто _t(…)
  if (runs.length === 1 && runs[0].run && hasCyr(runs[0])) return call(runs[0].run);
  if (!runs.some(o => o.run && hasCyr(o))) return null;
  let code = '`';
  for (const o of runs) {
    if (o.raw != null) code += tplEsc(o.raw);
    else if (o.rawE != null) code += '${' + o.rawE + '}';
    else if (!hasCyr(o)) for (const p of o.run) code += p.t != null ? tplEsc(p.t) : '${' + p.e + '}';
    else {
      // пробелы по краям оставляем снаружи — ключ перевода чище
      const parts = o.run.map(p => Object.assign({}, p));
      let lead = '', trail = '';
      if (parts[0].t != null) { lead = parts[0].t.match(/^\s*/)[0]; parts[0].t = parts[0].t.slice(lead.length); if (!parts[0].t) parts.shift(); }
      const z = parts[parts.length - 1];
      if (z && z.t != null) { trail = z.t.match(/\s*$/)[0]; z.t = z.t.slice(0, z.t.length - trail.length); if (!z.t) parts.pop(); }
      code += tplEsc(lead) + '${' + call(parts) + '}' + tplEsc(trail);
    }
  }
  return code + '`';
}

function wrapFile(file) {
  const src = fs.readFileSync(file, 'utf8');
  const ast = parse(src);
  const ms = new MagicString(src);
  let n = 0;
  const slice = node => { const s = ms.slice(node.start, node.end); return node.type === 'SequenceExpression' ? '(' + s + ')' : s; };
  function visit(node, parent) {
    // уже обёрнуто: _t("…", …) — внутрь первого аргумента не лезем
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === '_t') { node.arguments.slice(1).forEach(a => visit(a, node)); return; }
    for (const c of children(node)) visit(c, node);
    if (node.type === 'TaggedTemplateExpression') return;
    // цепочка 'текст' + выражение + 'текст' — целиком (верхний узел цепочки)
    if (isPlus(node) && !(isPlus(parent) && parent.left === node)) {
      const ops = flat(node);
      const k = ops.findIndex(o => isStr(o) || o.type === 'TemplateLiteral');
      if (k < 0 || !ops.some(o => (isStr(o) && CYR.test(o.value)) || (o.type === 'TemplateLiteral' && o.quasis.some(q => CYR.test(q.value.cooked))))) return;
      const items = [];
      if (k > 0) { let sub = node; for (let i = ops.length - 1; i >= k; i--) sub = sub.left; items.push({ e: k === 1 ? slice(ops[0]) : '(' + slice(sub) + ')' }); } // числа до первой строки складываются как числа
      for (const o of ops.slice(k)) {
        if (isStr(o)) items.push({ t: o.value });
        else if (o.type === 'TemplateLiteral' && !o.done) o.quasis.forEach((q, i) => { items.push({ t: q.value.cooked }); if (i < o.expressions.length) items.push({ e: slice(o.expressions[i]) }); });
        else items.push({ e: isPlus(o) || o.type === 'ConditionalExpression' || o.type === 'LogicalExpression' || o.type === 'AssignmentExpression' ? '(' + slice(o) + ')' : slice(o) });
      }
      const code = gen(items);
      if (code) { ms.overwrite(node.start, node.end, code); n++; }
      return;
    }
    if (isPlus(parent)) return; // части цепочки обработает её верхний узел
    if (node.type === 'TemplateLiteral' && !(parent && parent.type === 'TaggedTemplateExpression')) {
      if (!node.quasis.some(q => CYR.test(q.value.cooked))) return;
      const items = [];
      node.quasis.forEach((q, i) => { items.push({ t: q.value.cooked }); if (i < node.expressions.length) items.push({ e: slice(node.expressions[i]) }); });
      const code = gen(items);
      if (code) { ms.overwrite(node.start, node.end, code); n++; }
      return;
    }
    if (isStr(node) && CYR.test(node.value)) {
      if (parent && (parent.type === 'Property' || parent.type === 'MethodDefinition') && parent.key === node && !parent.computed) return;
      const code = gen([{ t: node.value }]);
      if (code) { ms.overwrite(node.start, node.end, code); n++; }
    }
  }
  visit(ast, null);
  if (n) fs.writeFileSync(file, ms.toString());
  return n;
}

/* ---------- extract: все ключи ---------- */
function keysOf(src) {
  const out = [];
  (function visit(node) {
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === '_t' && node.arguments[0] && isStr(node.arguments[0])) out.push(node.arguments[0].value);
    for (const c of children(node)) visit(c);
  })(parse(src));
  return out;
}
function htmlKeys() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const out = [];
  for (const m of html.matchAll(/>([^<]+)</g)) { const t = m[1].trim(); if (CYR.test(t)) out.push(t); }
  for (const m of html.matchAll(/\s(?:title|content|placeholder|aria-label|alt)="([^"]+)"/g)) if (CYR.test(m[1])) out.push(m[1]);
  return out;
}
function allKeys() {
  const seen = new Map(); // ключ → файл, где он встретился первым
  for (const f of files()) for (const k of keysOf(fs.readFileSync(path.join(JS, f), 'utf8'))) if (!seen.has(k)) seen.set(k, f);
  for (const k of htmlKeys()) if (!seen.has(k)) seen.set(k, 'index.html');
  return seen;
}
const readJSON = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const line = s => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t');
const unline = s => s.replace(/\\(\\|n|t)/g, (m, c) => (c === 'n' ? '\n' : c === 't' ? '\t' : '\\'));

function extract() {
  fs.mkdirSync(path.join(LANG, 'todo'), { recursive: true });
  const keys = allKeys();
  fs.writeFileSync(path.join(LANG, 'ru.json'), JSON.stringify([...keys.keys()], null, 1));
  for (const L of LANGS) {
    const tr = readJSON(path.join(LANG, L + '.json'), {});
    const todo = [...keys].filter(([k]) => tr[k] == null);
    let cur = '', txt = '';
    todo.forEach(([k, f], i) => { if (f !== cur) { txt += '# ' + f + '\n'; cur = f; } txt += (i + 1) + '\t' + line(k) + '\n'; });
    fs.writeFileSync(path.join(LANG, 'todo', L + '.txt'), txt);
    const unused = Object.keys(tr).filter(k => !keys.has(k)).length;
    console.log(`${L}: строк ${keys.size}, переведено ${keys.size - todo.length}, нужно перевести ${todo.length}${unused ? ', лишних ' + unused : ''}`);
  }
}
function merge(L, file) {
  const todo = fs.readFileSync(path.join(LANG, 'todo', L + '.txt'), 'utf8').split('\n').filter(l => /^\d+\t/.test(l));
  const byN = new Map(todo.map(l => { const i = l.indexOf('\t'); return [l.slice(0, i), unline(l.slice(i + 1))]; }));
  const trF = path.join(LANG, L + '.json'), tr = readJSON(trF, {});
  let ok = 0; const bad = [];
  for (const l of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = l.match(/^(\d+)\t(.*)$/); if (!m) continue;
    const ru = byN.get(m[1]); if (ru == null) { bad.push(m[1] + ': нет такого номера'); continue; }
    let t = unline(m[2]);
    const ph = s => (s.match(/\{\d+\}/g) || []).sort().join();
    if (ph(ru) !== ph(t)) { bad.push(m[1] + ': вставки не совпадают ' + ph(ru) + ' / ' + ph(t)); continue; }
    tr[ru] = t; ok++;
  }
  fs.writeFileSync(trF, JSON.stringify(tr, null, 1));
  console.log(`${L}: принято ${ok}` + (bad.length ? `, ошибки:\n  ` + bad.join('\n  ') : ''));
}
// короткий хеш русской строки — ключ в файле, который грузит игра (та же функция есть в js/i18n.js)
function hash(s) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
function build() {
  const keys = allKeys();
  for (const L of LANGS) {
    const tr = readJSON(path.join(LANG, L + '.json'), {}), out = {};
    let n = 0;
    for (const k of keys.keys()) {
      if (tr[k] == null) continue;
      const lead = k.match(/^\s*/)[0], trail = k.match(/\s*$/)[0]; // пробелы по краям — как в оригинале
      const h = hash(k);
      if (out[h] != null) throw new Error('совпали хеши: ' + k);
      out[h] = lead + tr[k].trim() + trail; n++;
    }
    fs.writeFileSync(path.join(LANG, L + '.js'), '/* Перевод CapEdu Valley (' + L + '). Собран из lang/' + L + '.json командой node tools/i18n.js build */\nCV_I18N(' + JSON.stringify(out) + ');\n');
    console.log(`${L}: ${n} из ${keys.size} строк`);
  }
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'wrap') { let t = 0; for (const f of rest.length ? rest : files()) { const n = wrapFile(path.join(JS, path.basename(f))); if (n) console.log(f, n); t += n; } console.log('обёрнуто', t); }
else if (cmd === 'extract') extract();
else if (cmd === 'merge') merge(rest[0], rest[1]);
else if (cmd === 'build') build();
else console.log('команды: wrap | extract | merge <язык> <файл> | build');
module.exports = { hash, gen };
