/* Зачёт «Международные организации» · одностраничный тренажёр без сборки */
(function () {
  'use strict';

  /* ================= данные и константы ================= */
  const T = window.TICKETS || [];
  const TN = new Map(T.map(t => [t.n, t]));
  const ORG = window.ORG;
  const OI = new Map(ORG.ITEMS.map(i => [i.id, i]));
  const OG = new Map(ORG.GROUPS.map(g => [g.id, g]));

  const EXAM_AT = '2026-12-21T10:00:00';
  const EXAM_DAY = '2026-12-21';
  const REVIEW_DAY = '2026-12-20';
  const CAL = ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'];
  const FIRST_DAY = '2026-12-09';
  const DEFAULT_OFF = ['2026-12-10', '2026-12-19'];
  const OTHER_EXAMS = ['2026-12-14', '2026-12-15'];
  const LIGHT_UNTIL = '2026-12-13';      // до этого дня включительно облегчённая норма
  const LAST_NEW = '2026-12-18';         // последний день новых билетов
  const W_LIGHT = 1, W_HEAVY = 2.5;      // 4 лёгких дня × 1 + 3 основных × 2,5: около 3 и 7–8 билетов
  const ORG_MIN = 5;                      // минут органиграммы в конце занятия
  const BREAK_MIN = 30;
  const RATE = { good: 'Рассказала', part: 'С подсказками', bad: 'Не помню' };
  const RATE_KEYS = ['good', 'part', 'bad'];
  const IMG = n => `img/decor/${n}.webp`;
  const CAT_JOKES = ['Бывает. Вернёмся через пару билетов.', 'Ничего, Бочарова тоже не сразу всё запомнила.', 'Записала в память золотой рыбки. Вернём через пару билетов.', 'Мяу. Ещё раз прочитаем и расскажем.', 'Это ещё не зачёт. Повторим чуть позже.'];

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const strip = h => String(h || '').replace(/<[^>]+>/g, '');
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k > 1 && k < 5 ? b : k === 1 ? a : c; };
  const pad = n => String(n).padStart(2, '0');
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const human = d => { const [y, m, dd] = d.split('-').map(Number); return `${dd} ${MONTHS[m - 1]}`; };
  const wd = d => WD[new Date(d + 'T12:00:00').getDay()];
  const fmtDT = iso => { if (!iso) return ''; const d = new Date(iso); return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const fmtSec = s => `${Math.floor(Math.max(0, s) / 60)}:${pad(Math.floor(Math.max(0, s) % 60))}`;
  const shortTitle = t => { const s = t.title.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\.$/, ''); return s.length > 95 ? s.slice(0, 92).replace(/\s\S*$/, '') + '…' : s; };

  // «сегодня»: можно подменить ?today=2026-12-16 для проверки
  const QS = new URLSearchParams(location.search);
  const FAKE = /^\d{4}-\d{2}-\d{2}$/.test(QS.get('today') || '') ? QS.get('today') : null;
  const now = () => FAKE ? new Date(FAKE + 'T' + (QS.get('time') || '12:00') + ':00') : new Date();
  const dstr = dt => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  const today = () => dstr(now());
  const addDays = (d, k) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + k); return dstr(x); };

  /* ================= состояние ================= */
  const KEY = 'mo-zachet-v1';
  const fresh = () => ({
    v: 1, createdAt: new Date().toISOString(), updatedAt: null,
    off: DEFAULT_OFF.slice(),
    t: {},            // n → {first, last, due, hist: [{d, r, at}], zach}
    pk: {},           // 'n:i' → {ok, bad, last}
    fc: {},           // 'n:i' → {ok, bad, last}  (имена и даты)
    org: { dec: {}, grp: {}, fn: {}, err: [], built: null, sec: {} },  // sec: день → секунды
    fav: [],
    drafts: {},       // черновики «Как на зачёте»
    days: {},         // день → {snap: {rem, rev: []}, done: bool, active: bool}
    stickers: {}, stickersNew: {}, stampNew: [],
    counts: { exam: 0, norms: 0 },
    settings: { prep: 15 },
    lastTransfer: null,
  });
  let st = load();
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return merge(s); } catch (e) { /* пусто */ }
    return fresh();
  }
  function merge(s) { const f = fresh(); return { ...f, ...s, org: { ...f.org, ...s.org }, counts: { ...f.counts, ...s.counts }, settings: { ...f.settings, ...s.settings } }; }
  function save() { st.updatedAt = new Date().toISOString(); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { toast('Не получилось сохранить: память браузера переполнена'); } }

  /* ================= календарь и план ================= */
  const isOff = d => st.off.includes(d);
  const isOtherExam = d => OTHER_EXAMS.includes(d);
  const isStudy = d => d >= FIRST_DAY && d <= REVIEW_DAY && !isOff(d) && !isOtherExam(d);
  const isNewDay = d => isStudy(d) && d <= LAST_NEW;
  const weight = d => d <= LIGHT_UNTIL ? W_LIGHT : W_HEAVY;
  const studyDays = () => CAL.filter(isStudy);
  function nextStudyDay(d, k) {
    let x = d, left = k;
    for (let i = 0; i < 20; i++) { x = addDays(x, 1); if (x > REVIEW_DAY) return REVIEW_DAY; if (isStudy(x) && --left === 0) return x; }
    return REVIEW_DAY;
  }
  const ts = n => st.t[n] || {};
  const introduced = n => !!ts(n).first;
  const learned = n => (ts(n).hist || []).some(h => h.r === 'good');
  const zachteno = n => new Set((ts(n).hist || []).filter(h => h.r === 'good').map(h => h.d)).size >= 2;
  const remainingNew = () => T.filter(t => !introduced(t.n)).length;
  function dueList(d) {
    if (d === REVIEW_DAY) return T.map(t => t.n);
    if (!isStudy(d)) return [];
    return T.filter(t => introduced(t.n) && ts(t.n).due && ts(t.n).due <= d).map(t => t.n);
  }
  function ensureDay(d) {
    if (!st.days[d]) st.days[d] = {};
    const D = st.days[d];
    if (!D.snap) { D.snap = { rem: remainingNew(), rev: dueList(d) }; save(); }
    return D;
  }
  function newQuota(d, rem) {
    if (d === REVIEW_DAY) return rem;               // отставание добираем 20-го
    if (!isNewDay(d) || rem <= 0) return 0;
    const days = CAL.filter(x => x >= d && isNewDay(x));
    const sum = days.reduce((s, x) => s + weight(x), 0);
    if (days.length <= 1) return rem;
    return Math.min(rem, Math.max(1, Math.round(rem * weight(d) / sum)));
  }
  const ratedOn = (n, d) => (ts(n).hist || []).some(h => h.d === d);
  const orgSec = d => (st.org.sec || {})[d] || 0;
  function plan(d = today()) {
    const D = ensureDay(d);
    const quota = newQuota(d, D.snap.rem);
    const newDone = T.filter(t => ts(t.n).first === d).length;
    const rev = D.snap.rev.filter(n => d === REVIEW_DAY || ts(n).first !== d);
    const revDone = rev.filter(n => ratedOn(n, d)).length;
    const orgNeed = isStudy(d) ? (d === REVIEW_DAY ? 0 : ORG_MIN * 60) : 0;
    const orgFull = d === REVIEW_DAY;               // 20-го: полная проверка органиграммы
    const orgDone = orgFull ? (st.org.built && st.org.built.day === d) : orgSec(d) >= orgNeed;
    const total = quota + rev.length;
    const done = Math.min(quota, newDone) + revDone;
    const any = total > 0 || orgNeed > 0 || orgFull;
    const complete = any && done >= total && orgDone;
    return { d, quota, newDone, rev, revDone, orgNeed, orgFull, orgDone, total, done, complete, study: isStudy(d), off: isOff(d), other: isOtherExam(d) };
  }
  function projection() {
    // сколько новых билетов выпадет на каждый день, если идти по плану
    let rem = remainingNew(); const t = today(); const out = {};
    CAL.forEach(d => {
      if (d < t) return;
      const q = d === t ? newQuota(d, ensureDay(d).snap.rem) - T.filter(x => ts(x.n).first === d).length : newQuota(d, rem);
      const qq = Math.max(0, q); out[d] = d === t ? newQuota(d, ensureDay(d).snap.rem) : qq; rem -= qq;
    });
    return out;
  }
  function active(d) { return T.some(t => ratedOn(t.n, d)) || orgSec(d) > 0 || Object.values(st.pk).some(p => p.day === d); }
  function streak() {
    let n = 0; const t = today();
    for (let i = CAL.length - 1; i >= 0; i--) {
      const d = CAL[i]; if (d > t) continue;
      if (active(d)) n++;
      else if (d === t || !isStudy(d)) continue;     // сегодня ещё в процессе; выходные и чужие экзамены серию не рвут
      else break;
    }
    return n;
  }

  /* ================= органиграмма: освоение ================= */
  const decItems = ORG.ITEMS.filter(i => i.a);
  function orgMastery() {
    let pts = 0, max = 0;
    ORG.ITEMS.forEach(i => { max++; if ((st.org.grp[i.id] || {}).last === 'k') pts++; if (i.a) { max++; if ((st.org.dec[i.id] || {}).last === 'k') pts++; } });
    ORG.FN_Q.forEach((q, k) => { max++; if ((st.org.fn[k] || {}).last === 'k') pts++; });
    return Math.round(pts / max * 100);
  }
  const orgMastered = () => orgMastery() >= 90;
  function orgMark(kind, id, ok) {
    const m = st.org[kind]; const s = m[id] || (m[id] = { ok: 0, bad: 0 });
    if (ok) s.ok++; else s.bad++;
    s.last = ok ? 'k' : 'u';
    const e = new Set(st.org.err); const key = kind + ':' + id;
    if (ok) e.delete(key); else e.add(key);
    st.org.err = [...e];
  }

  /* ================= SRS по билетам ================= */
  function rate(n, r, opts = {}) {
    const d = today();
    const s = st.t[n] || (st.t[n] = { hist: [] });
    const wasZach = zachteno(n);
    if (!s.first) s.first = d;
    s.hist.push({ d, r, at: new Date().toISOString() });
    s.last = r;
    if (r === 'bad') s.due = d;
    else if (r === 'part') s.due = nextStudyDay(d, 1);
    else s.due = nextStudyDay(d, 2);                 // не позже 20 декабря: nextStudyDay сам упирается в 20-е
    if (!wasZach && zachteno(n)) st.stampNew.push(n);
    save();
    if (r === 'bad' && !opts.quiet) catJoke();
    afterProgress();
  }
  function afterProgress() {
    checkStickers();
    const p = plan();
    const D = ensureDay(p.d);
    if (p.complete && !D.done) { D.done = true; st.counts.norms++; save(); setTimeout(normDone, 250); }
    if (T.every(t => zachteno(t.n)) && orgMastered() && !st.stickers['disco-ball']) { st.stickers['disco-ball'] = new Date().toISOString(); save(); setTimeout(() => nav('final'), 900); }
  }

  /* ================= наклейки ================= */
  const STICKERS = [
    { id: 'star-pink', title: 'Первый билет', hint: 'Первый билет рассказан' },
    { id: 'star-glitter-pink', title: '10 зачтено', hint: '10 билетов «зачтено»' },
    { id: 'orchid-coral', title: '20 зачтено', hint: '20 билетов «зачтено»' },
    { id: 'crystal', title: 'Кристалл', hint: 'Органиграмма собрана без ошибок' },
    { id: 'you-are-a-star', title: 'You’re a star', hint: 'Дневная норма выполнена' },
    { id: 'flame', title: 'Огонёк', hint: 'Серия 3 дня подряд' },
    { id: 'disco-ball', title: 'Диско-шар', hint: 'Все 34 билета зачтены, органиграмма освоена', big: true },
  ];
  function checkStickers() {
    const z = T.filter(t => zachteno(t.n)).length;
    const give = (id, ok) => { if (ok && !st.stickers[id]) { st.stickers[id] = new Date().toISOString(); st.stickersNew[id] = 1; toast(`Новая наклейка в зачётке: «${STICKERS.find(s => s.id === id).title}»`, IMG(id)); } };
    give('star-pink', T.some(t => learned(t.n)));
    give('star-glitter-pink', z >= 10);
    give('orchid-coral', z >= 20);
    give('flame', streak() >= 3);
    give('you-are-a-star', st.counts.norms >= 1);
    save();
  }

  /* ================= маршруты ================= */
  let R = { v: 'home', a: '' };
  function nav(v, a = '') { const h = '#/' + v + (a !== '' ? '/' + a : ''); if (location.hash !== h) location.hash = h; else route(); }
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    if (h.startsWith('p=')) return;
    const [v, a] = h.split('/');
    R = { v: v || 'home', a: a || '' };
    if (R.v === 'ticket' && !TN.get(+R.a)) R = { v: 'tickets', a: '' };
    stopTimers();
    if (R.v !== 'ticket' || !TV || TV.n !== +R.a) TV = R.v === 'ticket' ? newTV(+R.a) : null;
    render();
    window.scrollTo(0, 0);
  }
  const VIEWS = {};
  function render() {
    const app = $('#app');
    const f = VIEWS[R.v] || VIEWS.home;
    app.innerHTML = f(R.a);
    $$('.nav-link').forEach(l => l.classList.toggle('on', l.getAttribute('href') === '#/' + (R.v === 'ticket' ? 'tickets' : R.v)));
    $('#keysHint').innerHTML = keysHint();
    afterRender();
  }
  function afterRender() {
    if (R.v === 'book' && st.stampNew.length) { const list = st.stampNew.slice(); st.stampNew = []; save(); list.forEach((n, i) => { const el = $(`.stamp[data-n="${n}"]`); if (el) setTimeout(() => el.classList.add('hit'), 300 + i * 450); }); }
    if (R.v === 'book' && Object.keys(st.stickersNew).length) { Object.keys(st.stickersNew).forEach((id, i) => { const el = $(`.sticker-slot[data-st="${id}"]`); if (el) setTimeout(() => el.classList.add('stick'), 400 + i * 400); }); st.stickersNew = {}; save(); }
    if (R.v === 'home') tickCountdown();
    if (R.v === 'org') fitChart();
  }
  const k = (key, what) => `<span><kbd>${key}</kbd> ${what}</span>`;
  function keysHint() {
    if (R.v === 'home') return [k('Enter', 'начать занятие')].join('');
    if (R.v === 'ticket') return TV && TV.revealed ? [k('1', RATE.good.toLowerCase()), k('2', RATE.part.toLowerCase()), k('3', RATE.bad.toLowerCase()), k('Esc', 'назад')].join('') : [k('Ч', 'читать'), k('О', 'отчитать'), k('Пробел', 'открыть конспект'), k('Esc', 'назад')].join('');
    if (['pockets', 'facts', 'fish'].includes(R.v) || (R.v === 'org' && ['dec', 'fn', 'drill'].includes(OV.tab))) return [k('Пробел', 'перевернуть'), k('1', 'знаю'), k('2', 'не знаю')].join('');
    if (R.v === 'exam') return [k('Enter', 'дальше')].join('');
    return k('Esc', 'назад');
  }

  /* ================= общие куски ================= */
  const back = (v, a, label) => `<a class="back" href="#/${v}${a ? '/' + a : ''}">← ${esc(label)}</a>`;
  const dot = n => { const s = ts(n); const c = zachteno(n) ? 'zach' : s.last || ''; return `<i class="dot ${c}" title="${zachteno(n) ? 'зачтено' : s.last ? RATE[s.last] : 'ещё не учила'}"></i>`; };
  const dop = '<span class="dop">дополнено — сверь</span>';
  function bar(pct) { return `<div class="bar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`; }

  /* ================= главная ================= */
  function countdownParts() {
    const ms = new Date(EXAM_AT) - now();
    if (ms <= 0) return null;
    const m = Math.floor(ms / 60000);
    return { d: Math.floor(m / 1440), h: Math.floor(m % 1440 / 60), m: m % 60 };
  }
  let cdTimer = null;
  function tickCountdown() {
    clearInterval(cdTimer);
    const upd = () => { const el = $('#cd'); if (!el) return clearInterval(cdTimer); const c = countdownParts(); el.innerHTML = c ? `<b>${c.d}</b><span>${plural(c.d, 'день', 'дня', 'дней')}</span><b>${c.h}</b><span>ч</span><b>${pad(c.m)}</b><span>мин</span>` : '<b>Зачёт</b><span>сегодня, удачи!</span>'; };
    upd(); if (!FAKE) cdTimer = setInterval(upd, 30000);
  }
  function normText(p) {
    if (p.d === EXAM_DAY) return 'Утро зачёта: 15 минут на трудные кармашки и сноски органиграммы.';
    if (p.off) return 'Сегодня выходной. Отдыхай, план ждёт.';
    if (p.other) return 'Сегодня другой экзамен, норма 0. По желанию 10 минут органиграммы.';
    if (!p.study) return 'Сегодня занятий по плану нет.';
    if (p.d === REVIEW_DAY) return `Повторение всех 34 билетов, кармашков и полная проверка органиграммы.`;
    const parts = [];
    if (p.rev.length) parts.push(`${p.rev.length} ${plural(p.rev.length, 'повторение', 'повторения', 'повторений')}`);
    if (p.quota) parts.push(`${p.quota} ${plural(p.quota, 'новый билет', 'новых билета', 'новых билетов')}`);
    parts.push(`${ORG_MIN} минут органиграммы`);
    return parts.join(' + ');
  }
  function todayTickets(p) {
    const doneNew = T.filter(t => ts(t.n).first === p.d).map(t => t.n);
    const left = Math.max(0, p.quota - doneNew.length);
    const nextNew = T.filter(t => !introduced(t.n)).slice(0, left).map(t => t.n);
    return { doneNew, nextNew };
  }
  const nchips = (arr, done) => arr.map(n => `<a class="nchip ${done(n) ? 'ok' : ''}" href="#/ticket/${n}">${n}</a>`).join('');
  VIEWS.home = () => {
    const p = plan(), z = T.filter(t => zachteno(t.n)).length, l = T.filter(t => learned(t.n)).length, om = orgMastery(), sk = streak();
    const fish = fishItems().length, favN = st.fav.length;
    const start = p.d === EXAM_DAY ? 'Утро зачёта · 15 минут' : p.other ? '10 минут органиграммы' : p.off ? 'Всё равно позаниматься' : p.complete ? 'Ещё позаниматься' : 'Начать занятие';
    const { doneNew, nextNew } = todayTickets(p);
    const orgMin = Math.floor(orgSec(p.d) / 60);
    const rows = [];
    if (p.study && p.d !== REVIEW_DAY) {
      rows.push(['Повторить', p.rev.length ? nchips(p.rev, n => ratedOn(n, p.d)) : '<span class="muted">сегодня нечего</span>', p.rev.length ? `${p.revDone} / ${p.rev.length}` : '—', p.revDone >= p.rev.length]);
      rows.push(['Новые билеты', p.quota ? nchips([...doneNew, ...nextNew], n => ts(n).first === p.d) : '<span class="muted">новых нет</span>', p.quota ? `${Math.min(doneNew.length, p.quota)} / ${p.quota}` : '—', doneNew.length >= p.quota]);
      rows.push(['Органиграмма', '<span class="muted">расшифровки, группы, сноски</span>', `${Math.min(orgMin, ORG_MIN)} / ${ORG_MIN} мин`, p.orgDone]);
    } else if (p.d === REVIEW_DAY) {
      rows.push(['Все 34 билета', '<span class="muted">отчитать по плану</span>', `${p.revDone} / 34`, p.revDone >= 34]);
      rows.push(['Органиграмма', '<span class="muted">собрать всю схему</span>', p.orgDone ? 'готово' : '—', p.orgDone]);
    }
    const todo = rows.length ? `<ul class="todo">${rows.map(([t, mid, cnt, ok]) => `<li class="${ok ? 'ok' : ''}"><i class="chk"></i><b>${t}</b><span class="mid">${mid}</span><span class="cnt">${cnt}</span></li>`).join('')}</ul>` : `<p class="today-note">${esc(normText(p))}</p>`;
    const pr = (lbl, val, pct, sub) => `<div class="pr"><div class="pr-top"><span>${lbl}</span><b>${val}</b></div>${pct === null ? '' : bar(pct)}${sub ? `<small class="muted">${sub}</small>` : ''}</div>`;
    const link = (href, title, sub, img) => `<a class="ln" href="${href}">${img ? `<img src="${IMG(img)}" alt="">` : '<i class="ln-dot"></i>'}<span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span><em>→</em></a>`;
    return `<section class="home">
      <header class="home-head">
        <div><div class="eyebrow">Международные организации · проф. Бочарова З.С.</div>
          <h1>Зачёт <em>21 декабря</em>, 10:00</h1><p class="muted">Устно · 2 вопроса в билете · подготовка от 15 минут</p></div>
        <div class="cd" id="cd"></div>
      </header>
      <div class="home-grid">
        <div class="card today">
          <div class="sec-h"><span>Сегодня · ${human(p.d)}, ${wd(p.d)}</span><h2>План на день</h2></div>
          ${todo}
          <div class="today-foot">${p.total || p.orgNeed ? `<div class="today-bar">${bar(p.total ? p.done / p.total * 100 : p.orgDone ? 100 : 0)}<small class="muted">${p.complete ? 'Норма выполнена ✓' : 'Порядок: повторения → новые билеты → органиграмма'}</small></div>` : ''}
            <button class="btn btn-primary btn-big" data-act="start">${start}<small>Enter</small></button></div>
        </div>
        <div class="card prog">
          <div class="sec-h"><span>Прогресс</span><h2>Где я сейчас</h2></div>
          ${pr('Выучено', `${l} / 34`, l / 34 * 100, 'хотя бы раз «Рассказала»')}
          ${pr('Зачтено', `${z} / 34`, z / 34 * 100, '«Рассказала» в два разных дня')}
          ${pr('Органиграмма', `${om}%`, om, '')}
          <div class="pr streak"><img src="${IMG('flame')}" alt=""><div><b>${sk} ${plural(sk, 'день', 'дня', 'дней')} подряд</b><small class="muted">выходные серию не сбрасывают</small></div></div>
          <a class="btn btn-soft full" href="#/book">Открыть зачётку</a>
        </div>
      </div>
      <div class="sec-h out"><span>Тренировки</span><h2>Чем заняться ещё</h2></div>
      <div class="groups">
        <div class="card grp"><h3>Билеты</h3>
          ${link('#/tickets', 'Все 34 билета', 'план, конспект, факты, кармашки', 'star-pink')}
          ${link('#/exam', 'Как на зачёте', 'шар выдаёт два вопроса', 'ball13')}
          ${link('#/tickets/fav', 'Любимые', favN ? `${favN} ${plural(favN, 'билет', 'билета', 'билетов')}` : 'отметь сердечком в билете', 'peach-heart')}</div>
        <div class="card grp"><h3>Повторение</h3>
          ${link('#/pockets', 'Кармашки вперемешку', 'вопросы преподавателя', 'star-glitter-pink')}
          ${link('#/facts', 'Имена и даты', 'карточки из фактов', 'you-are-a-star')}
          ${link('#/fish', 'Память золотой рыбки', fish ? `${fish} забытых` : 'забытого пока нет', 'goldfish')}</div>
        <div class="card grp"><h3>Органиграмма ООН</h3>
          ${link('#/org', 'Схема', 'нажми на элемент, откроется карточка', 'crystal')}
          ${link('#/org/dec', 'Расшифруй · Куда относится', 'аббревиатуры и группы', 'orchid-coral')}
          ${link('#/org/build', 'Собери схему · Сноски', 'проверка всей схемы', 'disco-ball')}</div>
      </div>
      ${calendarHTML(p)}
    </section>`;
  };
  function calendarHTML(p) {
    const proj = projection();
    return `<div class="sec-h out"><span>Календарь</span><h2>План подготовки</h2></div><div class="card cal-card"><p class="muted small cal-tip">Нажми на день, чтобы сделать его выходным или вернуть. Новые билеты перераспределятся.</p>
      <div class="cal">${CAL.map(d => {
        const off = isOff(d), other = isOtherExam(d), t = today(), past = d < t, cur = d === t;
        let label, cls;
        if (d === '2026-12-08') { label = 'старт'; cls = 'none'; }
        else if (d === EXAM_DAY) { label = 'зачёт 10:00'; cls = 'exam'; }
        else if (other) { label = 'др. экзамен'; cls = 'other'; }
        else if (off) { label = 'выходной'; cls = 'off'; }
        else if (d === REVIEW_DAY) { label = 'повторение'; cls = 'review'; }
        else { const q = proj[d] ?? T.filter(x => ts(x.n).first === d).length; label = q ? `+${q} ${plural(q, 'билет', 'билета', 'билетов')}` : 'повторение'; cls = d <= LIGHT_UNTIL ? 'light' : 'heavy'; }
        const togg = d > '2026-12-08' && d < EXAM_DAY && !other;
        const done = st.days[d] && st.days[d].done;
        return `<button class="day ${cls} ${cur ? 'cur' : ''} ${past ? 'past' : ''}" ${togg ? `data-day="${d}"` : 'disabled'}><span class="wd">${wd(d)}</span><b>${+d.slice(8)}</b><span class="lbl">${label}</span>${done ? '<i class="ok">✓</i>' : ''}</button>`;
      }).join('')}</div>
      <div class="legend"><span class="lg light">облегчённо</span><span class="lg heavy">основная нагрузка</span><span class="lg review">повторение</span><span class="lg off">выходной</span><span class="lg other">другой экзамен</span></div></div>`;
  }

  /* ================= список билетов ================= */
  VIEWS.tickets = a => {
    const fav = a === 'fav';
    const list = fav ? T.filter(t => st.fav.includes(t.n)) : T;
    return `<section>${back('', '', 'Главная')}
      <div class="page-head"><h1>${fav ? '<img class="h-ico" src="' + IMG('peach-heart') + '" alt=""> Любимые билеты' : 'Все 34 билета'}</h1>
        <div class="btn-row"><a class="btn btn-soft" href="#/tickets${fav ? '' : '/fav'}">${fav ? 'Все билеты' : 'Любимые'}</a><button class="btn btn-soft" data-act="print">Распечатать конспект</button></div></div>
      ${fav && !list.length ? '<div class="card empty"><img src="' + IMG('peach-heart') + '" alt=""><p>Отметь сердечком билеты, которые хочешь вытянуть.</p></div>' : ''}
      <div class="t-list">${list.map(t => `<a class="card t-row" href="#/ticket/${t.n}">${dot(t.n)}<b class="num">${t.n}</b><span class="tt">${esc(shortTitle(t))}</span>
        <span class="meta">${zachteno(t.n) ? '<span class="stamp mini">зачтено</span>' : ''}${st.fav.includes(t.n) ? `<img class="fav-ico" src="${IMG('peach-heart')}" alt="любимый">` : ''}</span></a>`).join('')}</div>
      <p class="muted small center">Точки: <i class="dot good"></i> рассказала · <i class="dot part"></i> с подсказками · <i class="dot bad"></i> не помню · <i class="dot zach"></i> зачтено</p>
    </section>`;
  };

  /* ================= билет ================= */
  let TV = null;
  const newTV = n => ({ n, mode: SS && SS.cur && SS.cur.n === n && SS.cur.kind === 'rev' ? 'recite' : 'read', revealed: false, t0: null, rec: null, pk: {} });
  let REC = { mr: null, chunks: [], urls: {}, on: false };
  let tickTimer = null;
  function stopTimers() { clearInterval(tickTimer); tickTimer = null; clearInterval(XT && XT.iv); if (REC.on) stopRec(); }
  function planHTML(t) { return `<ol class="plan">${t.plan.map(p => `<li>${p}</li>`).join('')}</ol>`; }
  function noteHTML(t) { return t.note ? `<div class="note ${t.note.kind}"><b>${esc(t.note.title)}.</b> ${t.note.html}</div>` : ''; }
  function factsHTML(t) { return t.facts.length ? `<div class="facts"><h3>Имена, даты, названия</h3><ul>${t.facts.map(f => `<li>${f.html}</li>`).join('')}</ul></div>` : ''; }
  function pocketsHTML(t) {
    return `<div class="pockets-wrap"><h3>Кармашки <span class="muted small">вопросы, которые может задать преподаватель · ${t.pockets.length}</span></h3>
      <div class="pockets">${t.pockets.map((p, i) => pocketCard(t.n, i, TV.pk[i] || 0)).join('')}</div></div>`;
  }
  function pocketCard(n, i, stage) {
    const p = TN.get(n).pockets[i], s = st.pk[n + ':' + i] || {};
    return `<div class="pocket s${stage} ${s.last === 'k' ? 'known' : s.last === 'u' ? 'unknown' : ''}" data-pk="${n}:${i}">
      <div class="env"><span class="env-flap"></span><span class="env-num">${i + 1}</span></div>
      <div class="pk-card"><div class="pk-in"><div class="pk-front"><small>вопрос</small><p>${p.q}</p><span class="tap">нажми, чтобы перевернуть</span></div>
        <div class="pk-back"><small>ответ</small><p>${p.a}</p><div class="pk-btns"><button class="btn sm rate good" data-pkans="1">Знаю</button><button class="btn sm rate bad" data-pkans="0">Не знаю</button></div></div></div></div>
    </div>`;
  }
  const secH = (id, num, title, sub = '') => `<h2 class="t-sec-h" id="${id}"><i>${num}</i>${title}${sub ? `<small>${sub}</small>` : ''}</h2>`;
  VIEWS.ticket = a => {
    const t = TN.get(+a), s = ts(t.n), fav = st.fav.includes(t.n);
    const hist = (s.hist || []).slice(-8).map(h => `<i class="dot ${h.r}" title="${human(h.d)}: ${RATE[h.r]}"></i>`).join('');
    const read = TV.mode === 'read', shown = read || TV.revealed;
    const secs = read ? [['s-plan', 'План ответа'], ['s-ans', 'Конспект'], ['s-facts', 'Имена и даты'], ['s-pk', 'Кармашки']] : TV.revealed ? [['s-plan', 'План ответа'], ['s-rate', 'Оценка'], ['s-ans', 'Конспект'], ['s-facts', 'Имена и даты'], ['s-pk', 'Кармашки']] : [['s-plan', 'План ответа']];
    const side = `<aside class="t-side"><div class="card side-card">
      <div class="side-top"><span class="t-num">Билет ${t.n} из 34</span>${zachteno(t.n) ? '<span class="stamp sm">зачтено</span>' : ''}</div>
      <div class="seg full">${[['read', 'Читать'], ['recite', 'Отчитать']].map(([m, l]) => `<button class="seg-btn ${TV.mode === m ? 'on' : ''}" data-mode="${m}">${l}</button>`).join('')}</div>
      <p class="side-hint muted small">${read ? 'Прочитай всё по порядку, потом переходи к «Отчитать».' : 'Расскажи по плану вслух, потом открой конспект и оцени себя.'}</p>
      <nav class="toc">${secs.map(([id, l], i) => `<button data-jump="${id}"><i>${i + 1}</i>${l}</button>`).join('')}</nav>
      <dl class="side-meta"><dt>Оценки</dt><dd>${hist || '<span class="muted small">ещё не было</span>'}</dd>
        ${t.related.length ? `<dt>Связанные</dt><dd>${t.related.map(r => `<a href="#/ticket/${r}" class="chip">${r}</a>`).join('')}</dd>` : ''}</dl>
      <button class="fav-btn ${fav ? 'on' : ''}" data-act="fav"><img src="${IMG('peach-heart')}" alt=""><span>${fav ? 'В любимых' : 'Добавить в любимые'}</span></button>
      <div class="side-nav">${t.n > 1 ? `<a class="btn btn-soft sm" href="#/ticket/${t.n - 1}">← ${t.n - 1}</a>` : '<span></span>'}${t.n < 34 ? `<a class="btn btn-soft sm" href="#/ticket/${t.n + 1}">${t.n + 1} →</a>` : ''}</div>
    </div></aside>`;
    const rate = `<section class="card t-sec rate-card">${secH('s-rate', read ? '' : 2, 'Как получилось?')}<div class="rate-row">${RATE_KEYS.map((r, i) => `<button class="btn rate ${r}" data-rate="${r}"><span>${RATE[r]}</span><small><kbd>${i + 1}</kbd> ${schedText(t.n, r)}</small></button>`).join('')}</div></section>`;
    let n = 1;
    const planSec = `<section class="card t-sec ${read ? '' : 'big-plan'}">${secH('s-plan', n++, 'План ответа', read ? 'с этого начинаю ответ' : '')}${planHTML(t)}</section>`;
    let recite = '';
    if (!read) {
      const el = TV.t0 ? Math.floor((Date.now() - TV.t0) / 1000) : 0;
      recite = `<section class="card t-sec recite"><div class="rc-row"><div><span class="muted small">Время ответа</span><div class="big-timer" id="rcTime">${fmtSec(el)}</div></div>
          <div class="btn-row">${TV.t0 ? '<button class="btn btn-soft" data-act="rc-reset">Сбросить</button>' : '<button class="btn btn-soft" data-act="rc-go">Старт таймера</button>'}
            ${REC.on ? '<button class="btn rec on" data-act="rec-stop">■ Остановить запись</button>' : '<button class="btn rec" data-act="rec-start">● Записать голос</button>'}
            ${REC.urls[t.n] ? '<button class="btn btn-soft" data-act="rec-play">▶ Прослушать себя</button>' : ''}</div></div>
        <audio id="recAudio" class="hidden" controls></audio>
        ${TV.revealed ? '' : '<div class="center reveal-row"><button class="btn btn-primary btn-big" data-act="reveal">Открыть конспект<small>Пробел</small></button></div>'}</section>`;
      if (TV.revealed) { recite += rate; n++; }
    }
    const rest = shown ? `<section class="card t-sec">${secH('s-ans', n++, 'Конспект')}<div class="answer">${t.answer}</div></section>
      ${t.facts.length ? `<section class="card t-sec facts">${secH('s-facts', n++, 'Имена, даты, названия', 'спросит наверняка')}<ul>${t.facts.map(f => `<li>${f.html}</li>`).join('')}</ul></section>` : ''}
      <section class="card t-sec">${secH('s-pk', n++, 'Кармашки', `вопросы преподавателя · ${t.pockets.length} · нажми на конверт`)}<div class="pockets">${t.pockets.map((p, i) => pocketCard(t.n, i, TV.pk[i] || 0)).join('')}</div></section>
      ${read ? '<div class="center next-row"><button class="btn btn-primary btn-big" data-mode="recite">Готова отчитать →</button></div>' : ''}` : '';
    return `<section class="ticket-page">${SS ? sessBar() : back('tickets', '', 'Все билеты')}
      <header class="t-head"><span class="t-num">Билет ${t.n}</span><h1 class="t-title">${esc(t.title)}</h1></header>
      <div class="t-layout">${side}<div class="t-main">${noteHTML(t)}${planSec}${recite}${rest}</div></div></section>`;
  };
  function schedText(n, r) {
    const d = today();
    if (r === 'bad') return SS ? 'вернётся в этой же сессии' : 'вернётся сегодня';
    const x = r === 'part' ? nextStudyDay(d, 1) : nextStudyDay(d, 2);
    return r === 'good' ? `повтор ${human(x)}, и обязательно 20-го` : `повтор ${human(x)}`;
  }
  function startTick() {
    clearInterval(tickTimer);
    tickTimer = setInterval(() => { const el = $('#rcTime'); if (!el || !TV || !TV.t0) return; el.textContent = fmtSec((Date.now() - TV.t0) / 1000); }, 500);
  }
  async function startRec(key) {
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Этот браузер не умеет записывать звук'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      REC.chunks = []; REC.key = key;
      REC.mr = new MediaRecorder(stream);
      REC.mr.ondataavailable = e => { if (e.data.size) REC.chunks.push(e.data); };
      REC.mr.onstop = () => { stream.getTracks().forEach(t => t.stop()); const blob = new Blob(REC.chunks, { type: REC.mr.mimeType || 'audio/webm' }); if (REC.urls[REC.key]) URL.revokeObjectURL(REC.urls[REC.key]); REC.urls[REC.key] = URL.createObjectURL(blob); REC.on = false; render(); };
      REC.mr.start(); REC.on = true; render();
    } catch (e) { toast('Нет доступа к микрофону'); }
  }
  function stopRec() { if (REC.mr && REC.mr.state !== 'inactive') REC.mr.stop(); REC.on = false; }
  function playRec(key) { const a = $('#recAudio') || new Audio(); a.src = REC.urls[key]; a.classList.remove('hidden'); a.play(); }

  function catJoke() {
    openModal(`<img class="cat-face" src="${IMG('cat-facepalm')}" alt=""><h2>${esc(CAT_JOKES[rand(0, CAT_JOKES.length - 1)])}</h2><p class="muted">Билет попал в «Память золотой рыбки».</p><button class="btn btn-primary" data-close>Дальше</button>`, 'cat');
    setTimeout(() => { if ($('#modal.cat')) closeModal(); }, 2600);
  }

  /* ================= занятие ================= */
  let SS = null;
  function buildSession() {
    const p = plan(), d = p.d, q = [];
    if (d === EXAM_DAY) return { q: [{ kind: 'morning' }], pos: 0, d };
    if (p.other || (!p.study && !p.off)) return { q: [{ kind: 'org', min: 10 }], pos: 0, d };
    const rev = p.rev.filter(n => !ratedOn(n, d) || ts(n).last === 'bad');
    rev.forEach(n => q.push({ kind: 'rev', n }));
    const left = Math.max(0, p.quota - p.newDone);
    T.filter(t => !introduced(t.n)).slice(0, p.off ? 1 : left).forEach(t => q.push({ kind: 'new', n: t.n }));
    if (p.orgFull) q.push({ kind: 'build' });
    else q.push({ kind: 'org', min: ORG_MIN });
    return { q, pos: 0, d, startAt: Date.now() };
  }
  function startSession() {
    SS = buildSession();
    if (!SS.q.length) { SS = null; toast('На сегодня всё сделано'); return; }
    st.breakFrom = st.breakFrom || Date.now(); save();
    sessGo();
  }
  function sessGo() {
    if (!SS) return;
    if (SS.pos >= SS.q.length) { const done = SS; SS = null; nav('home'); toast(plan().complete ? 'Занятие окончено, норма выполнена!' : 'Занятие окончено'); return; }
    SS.cur = SS.q[SS.pos];
    const c = SS.cur;
    if (c.kind === 'rev' || c.kind === 'new') { TV = null; nav('ticket', c.n); }
    else if (c.kind === 'org') { OV = newOV('drill'); OV.drillMin = c.min; nav('org'); }
    else if (c.kind === 'build') { OV = newOV('build'); OV.buildSize = 'all'; nav('org'); }
    else if (c.kind === 'morning') { PV = newPV('morning'); nav('pockets', 'morning'); }
  }
  function sessNext() { if (!SS) return; SS.pos++; checkBreak(); sessGo(); }
  function sessBar() {
    const c = SS.cur || {}, total = SS.q.length;
    const lbl = c.kind === 'rev' ? 'повторение' : c.kind === 'new' ? 'новый билет' : c.kind === 'org' ? 'органиграмма' : c.kind === 'build' ? 'полная проверка схемы' : 'утро зачёта';
    return `<div class="sess-bar"><span class="pill">${lbl}</span><span>${SS.pos + 1} / ${total}</span><div class="bar thin"><i style="width:${Math.round(SS.pos / total * 100)}%"></i></div>
      ${c.kind === 'org' || c.kind === 'build' || c.kind === 'morning' ? '<button class="link" data-act="sess-skip">дальше</button>' : ''}<button class="link" data-act="sess-stop">закончить</button></div>`;
  }
  function checkBreak() {
    if (!st.breakFrom) return;
    if (Date.now() - st.breakFrom >= BREAK_MIN * 60000) {
      st.breakFrom = null; save();
      openModal(`<div class="orange-round"><img src="${IMG('orange')}" alt=""></div><h2>Перерыв</h2><p class="muted">Полчаса позади. Встань, попей воды, 5–10 минут без экрана.</p><div class="btn-row center"><button class="btn btn-primary" data-act="break-ok">Вернулась, продолжаем</button></div>`, 'break');
    }
  }
  function normDone() {
    const el = $('#slap');
    el.innerHTML = `<div class="slap-in"><img src="${IMG('you-are-a-star')}" alt=""><b>Норма на сегодня выполнена!</b></div>`;
    el.classList.remove('hidden'); el.classList.add('go');
    setTimeout(() => { el.classList.remove('go'); el.classList.add('hidden'); }, 2800);
  }

  /* ================= кармашки вперемешку и утро зачёта ================= */
  let PV = null;
  const newPV = kind => ({ kind, filter: '', deck: null, pos: 0, stage: 1, ok: 0, bad: 0, t0: Date.now() });
  function pocketPool(kind, filter) {
    const out = [];
    const studied = T.filter(t => introduced(t.n) || kind === 'all');
    studied.forEach(t => t.pockets.forEach((p, i) => { if (filter && +filter !== t.n) return; out.push({ type: 'pk', n: t.n, i }); }));
    if (kind === 'morning') {
      const hard = out.filter(x => (st.pk[x.n + ':' + x.i] || {}).bad > 0);
      const fn = ORG.FN_Q.map((q, k) => ({ type: 'fn', k }));
      return shuffle(hard).slice(0, 15).concat(shuffle(fn));
    }
    return out;
  }
  VIEWS.pockets = a => {
    if (!PV || (a === 'morning') !== (PV.kind === 'morning')) PV = newPV(a === 'morning' ? 'morning' : 'mix');
    const studied = T.filter(t => introduced(t.n));
    const title = PV.kind === 'morning' ? 'Утро зачёта' : 'Кармашки вперемешку';
    const head = `${SS ? sessBar() : back('', '', 'Главная')}<div class="page-head"><h1>${title}</h1></div>`;
    if (PV.kind === 'mix' && !studied.length) return `<section>${head}<div class="card empty"><span class="env-mini big"></span><p>Кармашки появятся, когда начнёшь учить билеты: здесь собираются вопросы по всем изученным.</p><button class="btn btn-soft" data-act="pk-all">Взять кармашки всех 34 билетов</button></div></section>`;
    if (!PV.deck || PV.pos >= PV.deck.length) {
      const pool = PV.kind === 'morning' ? null : pocketPool(PV.all ? 'all' : 'mix', PV.filter);
      return `<section>${head}<div class="card deck-start">
        ${PV.kind === 'morning' ? `<p>15 минут: кармашки, на которые ты отвечала «Не знаю», и вопросы по сноскам органиграммы.</p>` : `<p class="muted">Вопросы преподавателя из ${PV.all ? 'всех 34 билетов' : 'изученных билетов'}, вперемешку.</p>
          <div class="set-row"><select class="select" data-pkfilter><option value="">Все билеты</option>${(PV.all ? T : studied).map(t => `<option value="${t.n}" ${+PV.filter === t.n ? 'selected' : ''}>${t.n}. ${esc(shortTitle(t).slice(0, 60))}</option>`).join('')}</select></div>`}
        ${PV.deck ? `<p class="done-line">Готово: знаю ${PV.ok}, не знаю ${PV.bad}.</p>` : ''}
        <button class="btn btn-primary btn-big" data-act="pk-go">${PV.kind === 'morning' ? 'Начать' : `Начать: ${Math.min(20, pool.length)} ${plural(Math.min(20, pool.length), 'кармашек', 'кармашка', 'кармашков')}`}</button></div></section>`;
    }
    const it = PV.deck[PV.pos];
    let q, aa, src;
    if (it.type === 'fn') { q = esc(ORG.FN_Q[it.k].q); aa = esc(ORG.FN_Q[it.k].a); src = 'Органиграмма, сноски'; }
    else { const p = TN.get(it.n).pockets[it.i]; q = p.q; aa = p.a; src = `Билет ${it.n}`; }
    const left = PV.kind === 'morning' ? Math.max(0, 15 * 60 - (Date.now() - PV.t0) / 1000) : null;
    return `<section>${head}
      <div class="sess-bar"><span>${PV.pos + 1} / ${PV.deck.length}</span><div class="bar thin"><i style="width:${Math.round(PV.pos / PV.deck.length * 100)}%"></i></div>${left !== null ? `<span class="pill">${fmtSec(left)}</span>` : ''}<button class="link" data-act="pk-stop">закончить</button></div>
      <div class="solo-pocket s${PV.stage}" data-act="pk-flip">
        <div class="env big"><span class="env-flap"></span><span class="env-num">${esc(src)}</span></div>
        <div class="pk-card"><div class="pk-in"><div class="pk-front"><small>${esc(src)}</small><p>${q}</p><span class="tap">нажми или пробел</span></div>
          <div class="pk-back"><small>ответ</small><p>${aa}</p></div></div></div>
      </div>
      <div class="rate-row two">${PV.stage === 2 ? `<button class="btn rate good" data-act="pk-yes"><span>Знаю</span><small><kbd>1</kbd></small></button><button class="btn rate bad" data-act="pk-no"><span>Не знаю</span><small><kbd>2</kbd> вернётся через пару карточек</small></button>` : ''}</div>
    </section>`;
  };
  function pkStart() {
    if (PV.kind === 'morning') PV.deck = pocketPool('morning');
    else PV.deck = shuffle(pocketPool(PV.all ? 'all' : 'mix', PV.filter)).slice(0, 20);
    PV.pos = 0; PV.stage = 1; PV.ok = 0; PV.bad = 0; PV.t0 = Date.now(); render();
  }
  function markPocket(n, i, ok) {
    const key = n + ':' + i, s = st.pk[key] || (st.pk[key] = { ok: 0, bad: 0 });
    if (ok) s.ok++; else s.bad++;
    s.last = ok ? 'k' : 'u'; s.day = today(); save(); afterProgress();
  }
  function pkAnswer(ok) {
    if (!PV.deck || PV.stage !== 2) return;
    const it = PV.deck[PV.pos];
    if (it.type === 'fn') orgMark('fn', it.k, ok); else markPocket(it.n, it.i, ok);
    if (ok) PV.ok++; else { PV.bad++; PV.deck.splice(Math.min(PV.deck.length, PV.pos + 1 + rand(2, 3)), 0, it); }
    save();
    PV.pos++; PV.stage = 1;
    if (PV.kind === 'morning' && (Date.now() - PV.t0) / 1000 > 15 * 60) PV.pos = PV.deck.length;
    if (PV.pos >= PV.deck.length && SS && SS.cur && SS.cur.kind === 'morning') return sessNext();
    render();
  }

  /* ================= имена и даты ================= */
  let FV = { filter: '', deck: null, pos: 0, flipped: false, ok: 0, bad: 0, all: false };
  function factPool() {
    const out = [];
    T.forEach(t => { if (!FV.all && !introduced(t.n)) return; if (FV.filter && +FV.filter !== t.n) return; t.facts.forEach((f, i) => { if (f.card) out.push({ n: t.n, i }); }); });
    return out;
  }
  VIEWS.facts = () => {
    const studied = T.filter(t => introduced(t.n));
    const head = `${back('', '', 'Главная')}<div class="page-head"><h1>Имена и даты</h1></div>`;
    if (!studied.length && !FV.all) return `<section>${head}<div class="card empty"><span class="ico big">Aa</span><p>Карточки собираются из блоков «Имена, даты, названия» изученных билетов.</p><button class="btn btn-soft" data-act="fc-all">Взять карточки всех 34 билетов</button></div></section>`;
    if (!FV.deck || FV.pos >= FV.deck.length) {
      const pool = factPool();
      return `<section>${head}<div class="card deck-start"><p class="muted">Кто это? Когда? Что за документ? Сколько? Карточки из ${FV.all ? 'всех билетов' : 'изученных билетов'}.</p>
        <div class="set-row"><select class="select" data-fcfilter><option value="">Все билеты</option>${(FV.all ? T : studied).map(t => `<option value="${t.n}" ${+FV.filter === t.n ? 'selected' : ''}>${t.n}. ${esc(shortTitle(t).slice(0, 60))}</option>`).join('')}</select></div>
        ${FV.deck ? `<p class="done-line">Готово: знаю ${FV.ok}, не знаю ${FV.bad}.</p>` : ''}
        <button class="btn btn-primary btn-big" data-act="fc-go" ${pool.length ? '' : 'disabled'}>Начать: ${Math.min(25, pool.length)} ${plural(Math.min(25, pool.length), 'карточка', 'карточки', 'карточек')}</button></div></section>`;
    }
    const it = FV.deck[FV.pos], f = TN.get(it.n).facts[it.i], c = f.card;
    return `<section>${head}
      <div class="sess-bar"><span>${FV.pos + 1} / ${FV.deck.length}</span><div class="bar thin"><i style="width:${Math.round(FV.pos / FV.deck.length * 100)}%"></i></div><button class="link" data-act="fc-stop">закончить</button></div>
      <div class="flip ${FV.flipped ? 'is-flipped' : ''}" data-act="fc-flip"><div class="flip-inner">
        <div class="face front card"><small class="muted">Билет ${it.n} · ${c.cloze ? 'что пропущено?' : 'что это, кто это, когда?'}</small><div class="fc-word">${esc(c.f)}</div><span class="tap">нажми или пробел</span></div>
        <div class="face back card"><small class="muted">Билет ${it.n}</small><div class="fc-word sm">${esc(c.f)}</div><div class="fc-ans">${esc(c.b)}</div>${f.added ? dop : ''}</div>
      </div></div>
      <div class="rate-row two">${FV.flipped ? `<button class="btn rate good" data-act="fc-yes"><span>Знаю</span><small><kbd>1</kbd></small></button><button class="btn rate bad" data-act="fc-no"><span>Не знаю</span><small><kbd>2</kbd> вернётся через пару карточек</small></button>` : ''}</div></section>`;
  };
  function fcAnswer(ok) {
    if (!FV.deck || !FV.flipped) return;
    const it = FV.deck[FV.pos], key = it.n + ':' + it.i, s = st.fc[key] || (st.fc[key] = { ok: 0, bad: 0 });
    if (ok) { s.ok++; FV.ok++; } else { s.bad++; FV.bad++; FV.deck.splice(Math.min(FV.deck.length, FV.pos + 1 + rand(2, 3)), 0, it); }
    s.last = ok ? 'k' : 'u'; save();
    FV.pos++; FV.flipped = false; render();
  }

  /* ================= память золотой рыбки ================= */
  function fishItems() {
    const out = [];
    T.forEach(t => { if (ts(t.n).last === 'bad') out.push({ type: 't', n: t.n }); });
    Object.entries(st.pk).forEach(([k, s]) => { if (s.last === 'u') { const [n, i] = k.split(':').map(Number); if (TN.get(n) && TN.get(n).pockets[i]) out.push({ type: 'pk', n, i }); } });
    st.org.err.forEach(e => out.push({ type: 'org', e }));
    return out;
  }
  VIEWS.fish = () => {
    const items = fishItems();
    const tk = items.filter(x => x.type === 't'), pk = items.filter(x => x.type === 'pk'), og = items.filter(x => x.type === 'org');
    return `<section>${back('', '', 'Главная')}
      <div class="page-head"><h1><img class="h-ico" src="${IMG('goldfish')}" alt=""> Память золотой рыбки</h1></div>
      <p class="muted">Всё, на что ты ответила «Не помню» или «Не знаю». Как только расскажешь или ответишь правильно, оно уплывёт отсюда.</p>
      ${!items.length ? `<div class="card empty"><img src="${IMG('goldfish')}" alt=""><p>Пусто. Рыбка всё помнит!</p></div>` : ''}
      ${tk.length ? `<h2 class="sec-title">Билеты · ${tk.length}</h2><div class="t-list">${tk.map(x => { const t = TN.get(x.n); return `<a class="card t-row" href="#/ticket/${t.n}">${dot(t.n)}<b class="num">${t.n}</b><span class="tt">${esc(shortTitle(t))}</span></a>`; }).join('')}</div>` : ''}
      ${pk.length ? `<h2 class="sec-title">Кармашки · ${pk.length}</h2><div class="card"><div class="btn-row"><button class="btn btn-primary" data-act="fish-pk">Пройти забытые кармашки</button></div>
        <ul class="fish-list">${pk.slice(0, 40).map(x => `<li><a href="#/ticket/${x.n}">Билет ${x.n}</a>: ${TN.get(x.n).pockets[x.i].q}</li>`).join('')}</ul></div>` : ''}
      ${og.length ? `<h2 class="sec-title">Органиграмма · ${og.length}</h2><div class="card"><div class="btn-row"><button class="btn btn-primary" data-act="fish-org">Повторить ошибки органиграммы</button></div>
        <p class="muted small">${og.slice(0, 30).map(x => { const [kind, id] = x.e.split(':'); return kind === 'fn' ? 'сноска: ' + esc(ORG.FN_Q[+id].q) : esc((OI.get(id) || {}).a || (OI.get(id) || {}).ru || id); }).join(' · ')}</p></div>` : ''}
    </section>`;
  };

  /* ================= как на зачёте ================= */
  let XT = null;
  function pickExamPair() {
    const a = T.filter(t => t.n <= 17), b = T.filter(t => t.n > 17);
    const w = t => (zachteno(t.n) ? 1 : 3) + (ts(t.n).last === 'bad' ? 2 : 0);
    const pick = arr => { const tot = arr.reduce((s, t) => s + w(t), 0); let r = Math.random() * tot; for (const t of arr) { r -= w(t); if (r <= 0) return t.n; } return arr[0].n; };
    return [pick(a), pick(b)];
  }
  VIEWS.exam = () => {
    if (!XT) XT = { phase: 'ball', pair: null };
    const head = `${back('', '', 'Главная')}<div class="page-head"><h1><img class="h-ico" src="${IMG('ball13')}" alt=""> Как на зачёте</h1></div>`;
    if (XT.phase === 'ball' || XT.phase === 'shaking') {
      return `<section class="exam-page">${head}<div class="card ball-card">
        <button class="ball13 ${XT.phase === 'shaking' ? 'shake' : ''}" data-act="ball" aria-label="Тянуть билет"><img src="${IMG('ball13')}" alt=""></button>
        <p>Нажми на шар: он выдаст билет из двух вопросов, из первой и второй половины списка.</p>
        <div class="set-row center"><span class="muted">Подготовка:</span>${[5, 10, 15].map(m => `<button class="chip ${st.settings.prep === m ? 'on' : ''}" data-prep="${m}">${m} мин</button>`).join('')}</div>
        <p class="muted small">Сделано попыток: ${st.counts.exam}</p></div></section>`;
    }
    const [a, b] = XT.pair, A = TN.get(a), B = TN.get(b);
    const qs = `<div class="exam-qs"><div class="card eq"><span class="t-num">Вопрос 1 · билет ${a}</span><b>${esc(A.title)}</b></div><div class="card eq"><span class="t-num">Вопрос 2 · билет ${b}</span><b>${esc(B.title)}</b></div></div>`;
    if (XT.phase === 'prep') {
      const left = XT.end - Date.now();
      return `<section class="exam-page">${head}${qs}
        <div class="card"><div class="rc-row"><div><span class="muted small">Подготовка</span><div class="big-timer" id="xTime">${fmtSec(left / 1000)}</div></div>
          <div class="btn-row"><button class="btn btn-primary" data-act="x-answer">Отвечать <small>Enter</small></button></div></div>
          <label class="lbl" for="xDraft">План-черновик</label><textarea id="xDraft" class="draft" placeholder="Набросай план ответа на оба вопроса…">${esc(st.drafts.exam || '')}</textarea></div></section>`;
    }
    if (XT.phase === 'answer') {
      return `<section class="exam-page">${head}${qs}
        <div class="card"><div class="rc-row"><div><span class="muted small">Ответ</span><div class="big-timer" id="xTime">${fmtSec((Date.now() - XT.t0) / 1000)}</div></div>
          <div class="btn-row">${REC.on ? '<button class="btn rec on" data-act="rec-stop">■ Остановить запись</button>' : '<button class="btn rec" data-act="x-rec">● Записать ответ</button>'}${REC.urls.exam ? '<button class="btn btn-soft" data-act="x-play">▶ Прослушать себя</button>' : ''}
          <button class="btn btn-primary" data-act="x-pockets">Вопросы преподавателя →</button></div></div>
          <audio id="recAudio" class="hidden" controls></audio>
          ${st.drafts.exam ? `<details><summary>Мой черновик</summary><p class="pre">${esc(st.drafts.exam)}</p></details>` : ''}</div></section>`;
    }
    if (XT.phase === 'pockets') {
      const it = XT.pk[XT.pi], p = TN.get(it.n).pockets[it.i];
      return `<section class="exam-page">${head}
        <div class="card teacher"><span class="t-num">Дополнительный вопрос ${XT.pi + 1} из ${XT.pk.length} · билет ${it.n}</span><p class="tq">${p.q}</p>
          ${XT.pkOpen ? `<div class="ans">${p.a}</div><div class="rate-row two"><button class="btn rate good" data-act="x-pk-yes"><span>Знаю</span><small><kbd>1</kbd></small></button><button class="btn rate bad" data-act="x-pk-no"><span>Не знаю</span><small><kbd>2</kbd></small></button></div>` : '<button class="btn btn-soft" data-act="x-pk-open">Ответила вслух, показать ответ <small>Пробел</small></button>'}</div></section>`;
    }
    // сверка
    return `<section class="exam-page">${head}
      <p class="muted">Сверь ответ с конспектом и оцени оба вопроса. Оценка пойдёт в повторение, как в обычном занятии.</p>
      ${[A, B].map(t => `<div class="card x-check"><span class="t-num">Билет ${t.n}</span><h2>${esc(t.title)}</h2>${planHTML(t)}
        <details><summary>Полный конспект</summary><div class="answer">${t.answer}</div>${factsHTML(t)}</details>
        ${XT.rated[t.n] ? `<p class="done-line">Оценка: <b class="rt ${XT.rated[t.n]}">${RATE[XT.rated[t.n]]}</b></p>` : `<div class="rate-row">${RATE_KEYS.map(r => `<button class="btn rate ${r}" data-xrate="${r}" data-n="${t.n}"><span>${RATE[r]}</span></button>`).join('')}</div>`}</div>`).join('')}
      ${XT.rated[a] && XT.rated[b] ? '<div class="center"><button class="btn btn-primary btn-big" data-act="x-again">Ещё билет</button></div>' : ''}</section>`;
  };
  function xTick() {
    clearInterval(XT.iv);
    XT.iv = setInterval(() => {
      const el = $('#xTime'); if (!el || R.v !== 'exam') return clearInterval(XT.iv);
      if (XT.phase === 'prep') { const left = (XT.end - Date.now()) / 1000; el.textContent = fmtSec(left); el.classList.toggle('warn', left < 60); if (left <= 0) { clearInterval(XT.iv); toast('Время подготовки вышло'); xAnswer(); } }
      else el.textContent = fmtSec((Date.now() - XT.t0) / 1000);
    }, 500);
  }
  function xAnswer() { XT.phase = 'answer'; XT.t0 = Date.now(); render(); xTick(); }
  function xPockets() {
    if (REC.on) stopRec();
    const all = []; XT.pair.forEach(n => TN.get(n).pockets.forEach((p, i) => all.push({ n, i })));
    XT.pk = shuffle(all).slice(0, 3); XT.pi = 0; XT.pkOpen = false; XT.phase = 'pockets'; clearInterval(XT.iv); render();
  }
  function xPk(ok) { const it = XT.pk[XT.pi]; markPocket(it.n, it.i, ok); XT.pi++; XT.pkOpen = false; if (XT.pi >= XT.pk.length) { XT.phase = 'check'; XT.rated = {}; } render(); }

  /* ================= органиграмма ================= */
  let OV = null;
  const newOV = tab => ({ tab, zoom: 1, deck: null, pos: 0, flipped: false, ok: 0, bad: 0, choice: null, build: null, sel: null, t0: null });
  const COLS = [['ga', 'Генеральная Ассамблея', 'ga'], ['sc', 'Совет Безопасности', 'sc'], ['ec', 'Экономический и Социальный Совет', 'ec'], ['sec', 'Секретариат', 'sec']];
  function itemBtn(i, opts = {}) {
    const lbl = i.a ? `<b>${esc(i.a)}</b>${i.sup ? `<sup>${esc(i.sup)}</sup>` : ''} <span>${esc(i.ru)}</span>` : `<span class="nb">${esc(i.ru)}${i.sup ? `<sup>${esc(i.sup)}</sup>` : ''}</span>`;
    const err = st.org.err.includes('grp:' + i.id) || st.org.err.includes('dec:' + i.id);
    return `<button class="oi ${i.sub ? 'sub' : ''} ${err ? 'err' : ''}" data-oi="${i.id}">${lbl}</button>`;
  }
  const groupItems = g => ORG.ITEMS.filter(i => i.g === g);
  function groupBox(g, extraCls = '') {
    const G = OG.get(g);
    return `<div class="og ${extraCls}"><h4>${esc(G.title)}${G.sup ? `<sup>${G.sup}</sup>` : ''}</h4><div class="og-items">${groupItems(g).map(i => itemBtn(i)).join('')}</div></div>`;
  }
  function chartHTML() {
    const main = groupItems('main');
    return `<div class="chart-scroll" id="chartScroll"><div class="chart" id="chart">
      <div class="ch-title">Организация Объединенных Наций <span>органиграмма 2025</span></div>
      <div class="ch-grid">
        <div class="ch-main"><h3>Главные органы</h3>${main.map(i => `<button class="oi main m-${i.id}" data-oi="${i.id}">${esc(i.ru)}${i.sup ? `<sup>${i.sup}</sup>` : ''}</button>`).join('')}</div>
        <div class="ch-body">
          <div class="blk ga"><div class="blk-h">Вспомогательные органы <small>Генеральной Ассамблеи</small></div><div class="blk-g four">${['ga-ib', 'ga-fp', 'ga-rt', 'ga-other'].map(g => groupBox(g)).join('')}</div></div>
          <div class="blk sc"><div class="blk-h">Вспомогательные органы <small>Совета Безопасности</small></div><div class="blk-g">${groupBox('sc', 'flat')}</div></div>
          <div class="blk ec"><div class="blk-h">Комиссии и другие вспомогательные органы <small>ЭКОСОС</small></div><div class="blk-g four">${['ec-func', 'ec-reg', 'ec-other', 'ec-rt'].map(g => groupBox(g)).join('')}</div></div>
          <div class="blk sec"><div class="blk-h">Департаменты, управления и отделения<sup>7</sup> <small>Секретариата</small></div><div class="blk-g">${groupBox('sec', 'flat cols4')}</div></div>
        </div>
        <div class="ch-side">
          <div class="blk rel">${groupBox('rel')}</div>
          <div class="joint">${groupItems('joint').map(i => `<button class="oi jt" data-oi="${i.id}"><b>${esc(i.a || i.ru)}</b>${i.sup ? `<sup>${i.sup}</sup>` : ''}${i.a ? `<span>${esc(i.ru)}</span>` : ''}<em>${i.id === 'pbc' ? 'ГА + СБ' : 'ГА + ЭКОСОС'}</em></button>`).join('')}</div>
          <div class="blk spec">${groupBox('spec')}</div>
          <div class="notes"><h4>Примечания</h4><ol>${Object.entries(ORG.NOTES).map(([n, t]) => `<li value="${n}">${esc(t)}</li>`).join('')}</ol></div>
        </div>
      </div>
      <p class="ch-foot">${esc(ORG.FOOT)}</p>
    </div></div>`;
  }
  function fitChart() {
    if (!OV || OV.tab !== 'chart') return;
    const sc = $('#chartScroll'), ch = $('#chart'); if (!sc || !ch) return;
    if (OV.zoomAuto !== false) OV.zoom = Math.max(.55, Math.min(1, (sc.clientWidth - 2) / 1180));
    ch.style.zoom = OV.zoom;
    const z = $('[data-zoom="0"]'); if (z) z.textContent = Math.round(OV.zoom * 100) + '%';
  }
  function orgCard(id) {
    const i = OI.get(id), G = OG.get(i.g);
    const notes = (i.sup || '').split(',').map(x => x.trim()).filter(Boolean);
    const gnotes = (G.sup || '').split(',').map(x => x.trim()).filter(Boolean);
    const parentSub = i.sub ? OI.get(i.sub) : null;
    openModal(`<div class="org-card">
      <span class="t-num">${esc(G.parent ? G.parent + ' → ' : '')}${esc(G.title)}</span>
      <h2>${i.a ? esc(i.a) + ' · ' : ''}${esc(i.ru)}</h2>
      ${parentSub ? `<p class="muted small">Входит в ${esc(parentSub.a || parentSub.ru)}</p>` : ''}
      <p><b>Почему в этой группе:</b> ${esc(G.why)}</p>
      ${[...new Set([...notes, ...gnotes])].map(n => `<p class="fn-note"><sup>${n}</sup> ${esc(ORG.NOTES[n])}</p>`).join('')}
      ${i.head ? `<p><b>Руководитель (по конспекту):</b> ${esc(i.head)}</p>` : ''}
      <div class="added-box">${dop}
        <p><b>По-английски:</b> ${esc(i.en)}</p>
        <p><b>Штаб-квартира:</b> ${esc(i.hq)}${i.year ? ` · <b>создан(а):</b> ${esc(i.year)}` : ''}</p>
        <p>${esc(i.fn)}</p></div>
      ${i.t.length ? `<p><b>Билеты:</b> ${i.t.map(n => `<a class="chip" href="#/ticket/${n}" data-close>${n}</a>`).join(' ')}</p>` : ''}
      <button class="btn btn-soft" data-close>Закрыть</button></div>`);
  }
  VIEWS.org = a => {
    if (!OV || (a && OV.tab !== a && !OV.deck && !OV.build)) OV = newOV(['chart', 'dec', 'where', 'build', 'fn'].includes(a) ? a : (OV ? OV.tab : 'chart'));
    const om = orgMastery();
    const tabs = [['chart', 'Схема'], ['dec', 'Расшифруй'], ['where', 'Куда относится?'], ['build', 'Собери схему'], ['fn', 'Сноски']];
    const head = `${SS ? sessBar() : back('', '', 'Главная')}<div class="page-head"><h1>Органиграмма ООН</h1><div class="org-pct"><span>освоено</span><b>${om}%</b>${bar(om)}</div></div>
      ${OV.tab === 'drill' ? '' : `<div class="seg tabs">${tabs.map(([t, l]) => `<button class="seg-btn ${OV.tab === t ? 'on' : ''}" data-otab="${t}">${l}</button>`).join('')}</div>`}`;
    let body = '';
    if (OV.tab === 'chart') body = `<div class="zoom-row"><span class="muted small">Нажми на любой элемент, чтобы открыть карточку. По PDF ДГК ООН, март 2025.</span><span class="zoom"><button class="chip" data-zoom="-1">−</button><button class="chip" data-zoom="0">${Math.round(OV.zoom * 100)}%</button><button class="chip" data-zoom="1">+</button></span></div>${chartHTML()}`;
    else if (OV.tab === 'dec' || OV.tab === 'fn' || OV.tab === 'drill') body = quizHTML();
    else if (OV.tab === 'where') body = whereHTML();
    else if (OV.tab === 'build') body = buildHTML();
    return `<section class="org-page">${head}${body}</section>`;
  };
  // «Расшифруй», «Сноски» и 5 минут в занятии
  function orgDeck(kind) {
    const errFirst = (arr, key) => { const e = arr.filter(x => st.org.err.includes(key(x))), rest = arr.filter(x => !st.org.err.includes(key(x))); return shuffle(e).concat(shuffle(rest)); };
    if (kind === 'dec') return errFirst(decItems.map(i => ({ type: 'dec', id: i.id })), x => 'dec:' + x.id).slice(0, 20);
    if (kind === 'fn') return shuffle(ORG.FN_Q.map((q, k) => ({ type: 'fn', id: k })));
    // смесь для занятия: ошибки, потом новые и давно не виденные
    const pool = [];
    decItems.forEach(i => pool.push({ type: 'dec', id: i.id }));
    ORG.ITEMS.forEach(i => pool.push({ type: 'grp', id: i.id }));
    ORG.FN_Q.forEach((q, k) => pool.push({ type: 'fn', id: k }));
    const key = x => (x.type === 'grp' ? 'grp' : x.type) + ':' + x.id;
    const unseen = x => !(st.org[x.type === 'grp' ? 'grp' : x.type][x.id]);
    const e = pool.filter(x => st.org.err.includes(key(x)));
    const u = pool.filter(x => !st.org.err.includes(key(x)) && unseen(x));
    const r = pool.filter(x => !st.org.err.includes(key(x)) && !unseen(x));
    return shuffle(e).concat(shuffle(u), shuffle(r)).slice(0, 60);
  }
  function quizHTML() {
    if (!OV.deck) {
      const drill = OV.tab === 'drill';
      const title = drill ? `${OV.drillMin || ORG_MIN} минут органиграммы` : OV.tab === 'dec' ? 'Расшифруй аббревиатуру' : 'Вопросы по сноскам';
      const txt = drill ? 'Сначала твои ошибки, потом то, что ещё не встречалось: расшифровки, группы, сноски.' : OV.tab === 'dec' ? `Показываю аббревиатуру (всего ${decItems.length}), вспоминаешь полное название. Ошибки идут первыми.` : `${ORG.FN_Q.length} вопросов по примечаниям органиграммы.`;
      return `<div class="card deck-start"><h2>${title}</h2><p class="muted">${txt}</p>${OV.done ? `<p class="done-line">Готово: знаю ${OV.ok}, не знаю ${OV.bad}.</p>` : ''}<button class="btn btn-primary btn-big" data-act="o-go">Начать</button></div>`;
    }
    const it = OV.deck[OV.pos];
    const tleft = OV.tab === 'drill' ? Math.max(0, (OV.drillMin || ORG_MIN) * 60 - (Date.now() - OV.t0) / 1000) : null;
    const bar2 = `<div class="sess-bar"><span>${OV.pos + 1} / ${OV.deck.length}</span><div class="bar thin"><i style="width:${Math.round(OV.pos / OV.deck.length * 100)}%"></i></div>${tleft !== null ? `<span class="pill" id="oLeft">${fmtSec(tleft)}</span>` : ''}<button class="link" data-act="o-stop">закончить</button></div>`;
    if (it.type === 'grp') return bar2 + whereCard(it.id);
    let front, backH, src;
    if (it.type === 'dec') { const i = OI.get(it.id); front = `<div class="abbr">${esc(i.a)}</div>`; backH = `<div class="fc-ans">${esc(i.ru)}</div><p class="muted">${esc(i.en)}</p><p class="small">${esc(OG.get(i.g).short)}</p>`; src = 'расшифруй'; }
    else { const q = ORG.FN_Q[it.id]; front = `<div class="fc-word">${esc(q.q)}</div>`; backH = `<div class="fc-ans">${esc(q.a)}</div>`; src = 'сноски'; }
    return `${bar2}<div class="flip ${OV.flipped ? 'is-flipped' : ''}" data-act="o-flip"><div class="flip-inner">
      <div class="face front card"><small class="muted">${src}</small>${front}<span class="tap">нажми или пробел</span></div>
      <div class="face back card"><small class="muted">${src}</small>${it.type === 'dec' ? `<div class="abbr sm">${esc(OI.get(it.id).a)}</div>` : ''}${backH}</div></div></div>
      <div class="rate-row two">${OV.flipped ? `<button class="btn rate good" data-act="o-yes"><span>Знаю</span><small><kbd>1</kbd></small></button><button class="btn rate bad" data-act="o-no"><span>Не знаю</span><small><kbd>2</kbd></small></button>` : ''}</div>`;
  }
  const GROUP_OPTS = ORG.GROUPS.map(g => g.id);
  function whereCard(id) {
    const i = OI.get(id);
    if (!OV.choice || OV.choice.id !== id) {
      const wrong = shuffle(GROUP_OPTS.filter(g => g !== i.g)).slice(0, 5);
      OV.choice = { id, opts: shuffle([i.g, ...wrong]), picked: null };
    }
    const c = OV.choice;
    return `<div class="card where-card"><small class="muted">куда относится?</small><div class="abbr">${esc(i.a || '')}</div><p class="where-name">${esc(i.ru)}</p>
      <div class="opts">${c.opts.map(g => { const cls = c.picked ? (g === i.g ? 'right' : g === c.picked ? 'wrong' : '') : ''; return `<button class="opt ${cls}" data-gopt="${g}" ${c.picked ? 'disabled' : ''}>${esc(OG.get(g).short)}</button>`; }).join('')}</div>
      ${c.picked ? `<p class="${c.picked === i.g ? 'ok-line' : 'bad-line'}">${c.picked === i.g ? 'Верно!' : 'Нет: ' + esc(OG.get(i.g).short)}. <span class="muted">${esc(OG.get(i.g).why)}</span></p><button class="btn btn-primary" data-act="o-next">Дальше <small>Enter</small></button>` : ''}</div>`;
  }
  function whereHTML() {
    if (!OV.deck) return `<div class="card deck-start"><h2>Куда относится?</h2><p class="muted">Показываю организацию, выбираешь её группу в органиграмме. 20 вопросов, ошибки первыми.</p>${OV.done ? `<p class="done-line">Готово: верно ${OV.ok}, ошибок ${OV.bad}.</p>` : ''}<button class="btn btn-primary btn-big" data-act="o-go">Начать</button></div>`;
    return `<div class="sess-bar"><span>${OV.pos + 1} / ${OV.deck.length}</span><div class="bar thin"><i style="width:${Math.round(OV.pos / OV.deck.length * 100)}%"></i></div><button class="link" data-act="o-stop">закончить</button></div>${whereCard(OV.deck[OV.pos].id)}`;
  }
  function oStart() {
    OV.pos = 0; OV.ok = 0; OV.bad = 0; OV.flipped = false; OV.choice = null; OV.done = false; OV.t0 = Date.now();
    if (OV.tab === 'where') {
      const e = ORG.ITEMS.filter(i => st.org.err.includes('grp:' + i.id)), rest = ORG.ITEMS.filter(i => !st.org.err.includes('grp:' + i.id));
      OV.deck = shuffle(e).concat(shuffle(rest)).slice(0, 20).map(i => ({ type: 'grp', id: i.id }));
    } else OV.deck = orgDeck(OV.tab === 'drill' ? 'mix' : OV.tab);
    render(); if (OV.tab === 'drill') oTick();
  }
  let oIv = null;
  function oTick() {
    clearInterval(oIv);
    oIv = setInterval(() => {
      if (R.v !== 'org' || !OV || OV.tab !== 'drill' || !OV.deck) return clearInterval(oIv);
      const left = (OV.drillMin || ORG_MIN) * 60 - (Date.now() - OV.t0) / 1000;
      const el = $('#oLeft'); if (el) el.textContent = fmtSec(left);
      if (left <= 0) { clearInterval(oIv); oFinish(); }
    }, 1000);
  }
  function oCount() {
    if (!OV.lastCount) OV.lastCount = OV.t0;
    const add = Math.min(120, (Date.now() - OV.lastCount) / 1000); OV.lastCount = Date.now();
    const d = today(); st.org.sec[d] = (st.org.sec[d] || 0) + add;
  }
  function oAnswer(ok) {
    const it = OV.deck[OV.pos];
    orgMark(it.type === 'grp' ? 'grp' : it.type, it.id, ok);
    if (ok) OV.ok++; else { OV.bad++; if (OV.tab !== 'where') OV.deck.splice(Math.min(OV.deck.length, OV.pos + 1 + rand(2, 3)), 0, it); }
    oCount(); save(); afterProgress();
    OV.pos++; OV.flipped = false; OV.choice = null;
    const drillOver = OV.tab === 'drill' && (Date.now() - OV.t0) / 1000 >= (OV.drillMin || ORG_MIN) * 60;
    if (OV.pos >= OV.deck.length || drillOver) return oFinish();
    render();
  }
  function oFinish() {
    clearInterval(oIv);
    OV.deck = null; OV.done = true; save(); afterProgress();
    if (SS && SS.cur && SS.cur.kind === 'org') return sessNext();
    render();
  }
  // «Собери схему»
  function buildHTML() {
    const B = OV.build;
    if (!B) return `<div class="card deck-start"><h2>Собери схему</h2><p class="muted">Пустая органиграмма по группам. Перетащи названия на места (или нажми на название, а потом на группу). Потом «Проверить».</p>
      <div class="btn-row center"><button class="btn btn-primary" data-build="20">Раунд: 20 элементов</button><button class="btn btn-soft" data-build="all">Вся схема: ${ORG.ITEMS.length} элементов</button></div>
      <p class="muted small">Кристалл в зачётке — за всю схему без единой ошибки с первой проверки.</p></div>`;
    const placed = id => Object.entries(B.place).find(([, g]) => g === id);
    const chip = id => { const i = OI.get(id), res = B.checked ? (B.place[id] === i.g ? 'right' : 'wrong') : ''; return `<button class="bchip ${B.sel === id ? 'sel' : ''} ${res}" draggable="${!B.checked}" data-bchip="${id}">${esc(i.a || i.ru)}${i.a ? `<small>${esc(i.ru.length > 60 ? i.ru.slice(0, 57) + '…' : i.ru)}</small>` : ''}</button>`; };
    const pool = B.items.filter(id => !B.place[id]);
    const zone = g => `<div class="bzone" data-bzone="${g}"><h4>${esc(OG.get(g).short)}</h4><div class="bz-items">${B.items.filter(id => B.place[id] === g).map(chip).join('')}</div></div>`;
    const errs = B.checked ? B.items.filter(id => B.place[id] !== OI.get(id).g).length : 0;
    return `<div class="card build">
      <div class="build-top"><span class="muted small">Разложено ${B.items.length - pool.length} из ${B.items.length}</span>
        <div class="btn-row">${B.checked ? `<span class="${errs ? 'bad-line' : 'ok-line'}">${errs ? `Ошибок: ${errs}` : 'Без ошибок!'}</span><button class="btn btn-soft" data-act="b-fix">Исправить ошибки</button><button class="btn btn-soft" data-act="b-new">Новая сборка</button>` : `<button class="btn btn-primary" data-act="b-check" ${pool.length ? 'disabled' : ''}>Проверить</button>`}</div></div>
      ${pool.length ? `<div class="bpool">${pool.map(chip).join('')}</div>` : ''}
      <div class="bzones">${GROUP_OPTS.map(zone).join('')}</div>
      <p class="muted small mobile-only">На телефоне: нажми на название, потом на группу.</p></div>`;
  }
  function buildNew(size) {
    const ids = shuffle(ORG.ITEMS.map(i => i.id));
    OV.build = { size, items: size === 'all' ? ids : ids.slice(0, 20), place: {}, sel: null, checked: false, firstCheck: null };
    render();
  }
  function buildPlace(id, g) { const B = OV.build; if (!B || B.checked) return; B.place[id] = g; B.sel = null; render(); }
  function buildCheck() {
    const B = OV.build;
    const errs = B.items.filter(id => B.place[id] !== OI.get(id).g);
    B.items.forEach(id => orgMark('grp', id, B.place[id] === OI.get(id).g));
    B.checked = true;
    if (B.firstCheck === null) B.firstCheck = errs.length;
    if (B.size === 'all') { st.org.built = { day: today(), errors: errs.length }; if (B.firstCheck === 0 && !st.stickers.crystal) { st.stickers.crystal = new Date().toISOString(); st.stickersNew.crystal = 1; toast('Кристалл: органиграмма собрана без ошибок!', IMG('crystal')); } }
    oCount(); save(); afterProgress(); render();
    if (SS && SS.cur && SS.cur.kind === 'build') setTimeout(() => toast('Готово. Нажми «дальше» вверху, чтобы продолжить занятие'), 400);
  }

  /* ================= зачётка ================= */
  VIEWS.book = () => {
    const z = T.filter(t => zachteno(t.n)).length, om = orgMastery();
    const row = t => { const dz = zachteno(t.n) ? [...new Set(ts(t.n).hist.filter(h => h.r === 'good').map(h => h.d))][1] : null; return `<a class="zrow" href="#/ticket/${t.n}"><span class="zn">${t.n}</span><span class="zt">${esc(shortTitle(t))}</span><span class="zr">${(ts(t.n).hist || []).slice(-4).map(h => `<i class="dot ${h.r}"></i>`).join('')}</span><span class="zs">${zachteno(t.n) ? `<span class="stamp" data-n="${t.n}">зачтено</span>` : ''}</span><span class="zd">${dz ? human(dz) : ''}</span></a>`; };
    return `<section class="book-page">${back('', '', 'Главная')}
      <div class="book">
        <div class="book-cover"><span>Зачётная книжка</span><b>Международные организации</b><small>проф. Бочарова З.С. · зачёт 21.12.2026</small><div class="book-sum">Зачтено <b>${z}</b> из 34</div></div>
        <div class="spread">
          <div class="page"><div class="zhead"><span>№</span><span>Билет</span><span>Оценки</span><span>Отметка</span><span>Дата</span></div>${T.slice(0, 17).map(row).join('')}</div>
          <div class="page"><div class="zhead"><span>№</span><span>Билет</span><span>Оценки</span><span>Отметка</span><span>Дата</span></div>${T.slice(17).map(row).join('')}
            <a class="zrow org-row" href="#/org"><span class="zn">★</span><span class="zt"><b>Органиграмма ООН</b></span><span class="zr">${bar(om)}</span><span class="zs"><b>${om}%</b></span><span class="zd">${orgMastered() ? '<span class="stamp sm">освоено</span>' : ''}</span></a></div>
        </div>
      </div>
      <p class="muted small center">«Зачтено» ставится, когда билет оценён «Рассказала» два раза в разные дни.</p>
      <h2 class="sec-title">Награды</h2>
      <div class="stickers">${STICKERS.map(s => { const on = !!st.stickers[s.id]; return `<div class="sticker-slot ${on ? 'on' : ''} ${s.big ? 'big' : ''}" data-st="${s.id}"><img src="${IMG(s.id)}" alt=""><b>${esc(s.title)}</b><span class="muted small">${on ? 'получена ' + fmtDT(st.stickers[s.id]) : esc(s.hint)}</span></div>`; }).join('')}</div>
    </section>`;
  };

  /* ================= финал ================= */
  VIEWS.final = () => `<section class="final">
    <div class="disco-wrap"><div class="rays"></div><img class="disco" src="${IMG('disco-ball')}" alt="">${Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, r = 46 + (i % 3) * 9; return `<i class="glint" style="left:${50 + Math.cos(a) * r}%;top:${50 + Math.sin(a) * r}%;animation-delay:${(i * 0.37 % 2).toFixed(2)}s"></i>`; }).join('')}</div>
    <h1>Все 34 билета <em>зачтены</em></h1><p>И органиграмма освоена. Ты готова к зачёту 21 декабря!</p>
    <div class="btn-row center"><a class="btn btn-primary" href="#/book">Открыть зачётку</a><a class="btn btn-soft" href="#/">На главную</a></div></section>`;

  /* ================= печать ================= */
  VIEWS.print = () => `<section class="print-page"><div class="no-print">${back('tickets', '', 'Билеты')}<p class="muted">Сейчас откроется окно печати. Чтобы сохранить PDF, выбери «Сохранить как PDF».</p><button class="btn btn-primary" data-act="do-print">Печать</button></div>
    <h1 class="p-title">Международные организации · конспект 34 билетов</h1><p class="muted">Проф. Бочарова З.С. · зачёт 21 декабря 2026, 10:00</p>
    ${T.map(t => `<article class="p-ticket"><h2>Билет ${t.n}. ${esc(t.title)}</h2>${t.note ? `<div class="note ${t.note.kind}"><b>${esc(t.note.title)}.</b> ${t.note.html}</div>` : ''}
      <h3>План ответа</h3>${planHTML(t)}<h3>Конспект</h3><div class="answer">${t.answer}</div>${factsHTML(t)}
      <h3>Кармашки</h3><ol class="p-pk">${t.pockets.map(p => `<li><b>${p.q}</b><br>${p.a}</li>`).join('')}</ol></article>`).join('')}</section>`;

  /* ================= перенос, экспорт, сброс ================= */
  async function pack(obj) {
    const json = JSON.stringify(obj);
    if (window.CompressionStream) {
      const cs = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      const buf = new Uint8Array(await new Response(cs).arrayBuffer());
      return 'z' + b64(buf);
    }
    return 'u' + b64(new TextEncoder().encode(json));
  }
  async function unpack(s) {
    const bytes = unb64(s.slice(1));
    if (s[0] === 'z') { const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return JSON.parse(await new Response(ds).text()); }
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  function b64(u8) { let s = ''; u8.forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = atob(s); return Uint8Array.from(bin, c => c.charCodeAt(0)); }
  async function shareLink() {
    const payload = { savedAt: new Date().toISOString(), state: st };
    const url = location.origin + location.pathname + '#p=' + await pack(payload);
    st.lastTransfer = payload.savedAt; save();
    try { await navigator.clipboard.writeText(url); toast('Ссылка скопирована. Открой её на другом устройстве.'); }
    catch (e) { openModal(`<h2>Ссылка для переноса</h2><p class="muted">Скопируй и открой на другом устройстве.</p><textarea class="draft" readonly>${esc(url)}</textarea><button class="btn btn-soft" data-close>Закрыть</button>`); }
  }
  let PENDING = null;
  async function checkHashImport() {
    if (!location.hash.startsWith('#p=')) return false;
    try {
      PENDING = await unpack(location.hash.slice(3));
      history.replaceState(null, '', location.pathname + location.search + '#/');
      const newer = st.updatedAt && st.updatedAt > PENDING.savedAt;
      openModal(`<img class="cat-face sm" src="${IMG('star-glitter-pink')}" alt=""><h2>Загрузить прогресс от ${fmtDT(PENDING.savedAt)}?</h2>
        ${newer ? `<p class="bad-line">Внимание: на этом устройстве прогресс новее (${fmtDT(st.updatedAt)}). Он будет заменён.</p>` : '<p class="muted">Прогресс на этом устройстве будет заменён.</p>'}
        <div class="btn-row center"><button class="btn btn-primary" data-act="import-yes">Загрузить</button><button class="btn btn-soft" data-close>Отмена</button></div>`);
    } catch (e) { toast('Ссылка повреждена: прогресс не загружен'); history.replaceState(null, '', location.pathname + location.search + '#/'); }
    return true;
  }
  function doImport() { if (!PENDING) return; st = merge(PENDING.state); PENDING = null; save(); closeModal(); route(); toast('Прогресс загружен'); }
  function exportFile() {
    const blob = new Blob([JSON.stringify({ savedAt: new Date().toISOString(), state: st }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `zachet-mo-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function importFile() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { try { const p = JSON.parse(rd.result); if (!p.state || p.state.v !== 1) throw 0; PENDING = p; openModal(`<h2>Загрузить прогресс от ${fmtDT(p.savedAt)}?</h2><p class="muted">Прогресс на этом устройстве будет заменён.</p><div class="btn-row center"><button class="btn btn-primary" data-act="import-yes">Загрузить</button><button class="btn btn-soft" data-close>Отмена</button></div>`); } catch (e) { toast('Это не файл прогресса'); } }; rd.readAsText(f); };
    inp.click();
  }
  function menu() {
    openModal(`<h2>Прогресс</h2>
      <div class="menu-list">
        <button class="btn btn-soft" data-act="share">Перенести на другое устройство<small>ссылка копируется в буфер</small></button>
        <button class="btn btn-soft" data-act="export">Экспорт в файл</button>
        <button class="btn btn-soft" data-act="import">Импорт из файла</button>
        <button class="btn btn-soft" data-act="print">Распечатать конспект</button>
        <button class="btn btn-soft danger" data-act="reset">Сбросить прогресс</button>
      </div>
      <p class="muted small">Сохраняется в этом браузере после каждого действия${st.updatedAt ? ` · последнее: ${fmtDT(st.updatedAt)}` : ''}.${st.lastTransfer ? ` Ссылка для переноса создана ${fmtDT(st.lastTransfer)}.` : ''}</p>`);
  }

  /* ================= модалка и тосты ================= */
  function openModal(html, cls = '') { const m = $('#modal'); $('#modalBox').innerHTML = html; m.className = 'modal ' + cls; }
  function closeModal() { $('#modal').className = 'modal hidden'; }
  const modalOpen = () => !$('#modal').classList.contains('hidden');
  function toast(text, img) {
    const el = document.createElement('div'); el.className = 'toast';
    el.innerHTML = (img ? `<img src="${img}" alt="">` : '') + `<span>${esc(text)}</span>`;
    $('#toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), 3800); setTimeout(() => el.remove(), 4300);
  }

  /* ================= события ================= */
  document.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-close]')) { closeModal(); if (!t.closest('a')) return; }
    const jmp = t.closest('[data-jump]'); if (jmp) { const el = document.getElementById(jmp.dataset.jump); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 80, behavior: 'smooth' }); return; }
    const day = t.closest('[data-day]');
    if (day) { const d = day.dataset.day; st.off = isOff(d) ? st.off.filter(x => x !== d) : [...st.off, d]; save(); render(); toast(isOff(d) ? `${human(d)}: выходной, план пересчитан` : `${human(d)}: учебный день, план пересчитан`); return; }
    const oi = t.closest('[data-oi]'); if (oi && OV && OV.tab === 'chart') { orgCard(oi.dataset.oi); return; }
    const pk = t.closest('.pocket[data-pk]');
    if (pk) {
      const [n, i] = pk.dataset.pk.split(':').map(Number);
      const ans = t.closest('[data-pkans]');
      if (ans) { markPocket(n, i, ans.dataset.pkans === '1'); TV.pk[i] = 0; pk.outerHTML = pocketCard(n, i, 0); return; }
      const stage = TV.pk[i] || 0; TV.pk[i] = stage >= 2 ? 0 : stage + 1;
      pk.className = pk.className.replace(/\bs\d\b/, 's' + TV.pk[i]); return;
    }
    if (t.closest('[data-mode]')) { TV.mode = t.closest('[data-mode]').dataset.mode; if (TV.mode === 'recite') TV.revealed = false; render(); window.scrollTo(0, 0); return; }
    if (t.closest('[data-rate]')) { const r = t.closest('[data-rate]').dataset.rate; doRate(r); return; }
    if (t.closest('[data-otab]')) { const tb = t.closest('[data-otab]').dataset.otab; OV = newOV(tb); if (SS) render(); else nav('org', tb); return; }
    if (t.closest('[data-zoom]')) { const z = +t.closest('[data-zoom]').dataset.zoom; if (z === 0) OV.zoomAuto = true; else { OV.zoomAuto = false; OV.zoom = Math.max(.4, Math.min(1.6, OV.zoom + z * .15)); } fitChart(); return; }
    if (t.closest('[data-gopt]')) { const g = t.closest('[data-gopt]').dataset.gopt, c = OV.choice; if (c.picked) return; c.picked = g; const ok = g === OI.get(c.id).g; orgMark('grp', c.id, ok); if (ok) OV.ok++; else OV.bad++; oCount(); save(); render(); return; }
    if (t.closest('[data-build]')) { buildNew(t.closest('[data-build]').dataset.build); return; }
    const bc = t.closest('[data-bchip]'); const bz0 = t.closest('[data-bzone]'); if (bc && bz0 && OV && OV.build && OV.build.sel && OV.build.sel !== bc.dataset.bchip) { buildPlace(OV.build.sel, bz0.dataset.bzone); return; }
    if (bc && OV.build && !OV.build.checked) { OV.build.sel = OV.build.sel === bc.dataset.bchip ? null : bc.dataset.bchip; render(); return; }
    const bz = t.closest('[data-bzone]'); if (bz && OV.build && OV.build.sel) { buildPlace(OV.build.sel, bz.dataset.bzone); return; }
    if (t.closest('[data-prep]')) { st.settings.prep = +t.closest('[data-prep]').dataset.prep; save(); render(); return; }
    if (t.closest('[data-xrate]')) { const b = t.closest('[data-xrate]'); const n = +b.dataset.n, r = b.dataset.xrate; rate(n, r); XT.rated[n] = r; if (XT.rated[XT.pair[0]] && XT.rated[XT.pair[1]]) { st.counts.exam++; save(); } render(); return; }
    const a = t.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'start') startSession();
    else if (act === 'menu') menu();
    else if (act === 'fav') { const n = TV.n; st.fav = st.fav.includes(n) ? st.fav.filter(x => x !== n) : [...st.fav, n]; save(); render(); }
    else if (act === 'reveal') { TV.revealed = true; render(); }
    else if (act === 'rc-go') { TV.t0 = Date.now(); render(); startTick(); }
    else if (act === 'rc-reset') { TV.t0 = null; render(); }
    else if (act === 'rec-start') { if (!TV.t0) { TV.t0 = Date.now(); startTick(); } startRec(TV.n); }
    else if (act === 'rec-stop') stopRec();
    else if (act === 'rec-play') playRec(TV.n);
    else if (act === 'sess-stop') { SS = null; nav('home'); }
    else if (act === 'sess-skip') { if (OV) { clearInterval(oIv); oCount(); save(); } sessNext(); }
    else if (act === 'break-ok') { closeModal(); st.breakFrom = Date.now(); save(); }
    else if (act === 'pk-go') pkStart();
    else if (act === 'pk-all') { PV.all = true; render(); }
    else if (act === 'pk-flip') { if (PV.stage === 1) { PV.stage = 2; render(); } }
    else if (act === 'pk-yes') pkAnswer(true);
    else if (act === 'pk-no') pkAnswer(false);
    else if (act === 'pk-stop') { PV.deck = null; if (SS && SS.cur && SS.cur.kind === 'morning') return sessNext(); render(); }
    else if (act === 'fc-go') { FV.deck = shuffle(factPool()).slice(0, 25); FV.pos = 0; FV.flipped = false; FV.ok = 0; FV.bad = 0; render(); }
    else if (act === 'fc-all') { FV.all = true; render(); }
    else if (act === 'fc-flip') { FV.flipped = !FV.flipped; render(); }
    else if (act === 'fc-yes') fcAnswer(true);
    else if (act === 'fc-no') fcAnswer(false);
    else if (act === 'fc-stop') { FV.deck = null; render(); }
    else if (act === 'fish-pk') { PV = newPV('mix'); PV.deck = shuffle(fishItems().filter(x => x.type === 'pk').map(x => ({ type: 'pk', n: x.n, i: x.i }))); nav('pockets'); }
    else if (act === 'fish-org') { OV = newOV('drill'); OV.drillMin = 10; nav('org'); setTimeout(() => { if (OV) oStart(); }, 50); }
    else if (act === 'ball') { if (XT.phase !== 'ball') return; XT.phase = 'shaking'; render(); setTimeout(() => { XT.pair = pickExamPair(); XT.phase = 'prep'; XT.end = Date.now() + st.settings.prep * 60000; render(); xTick(); }, 1300); }
    else if (act === 'x-answer') xAnswer();
    else if (act === 'x-rec') startRec('exam');
    else if (act === 'x-play') playRec('exam');
    else if (act === 'x-pockets') xPockets();
    else if (act === 'x-pk-open') { XT.pkOpen = true; render(); }
    else if (act === 'x-pk-yes') xPk(true);
    else if (act === 'x-pk-no') xPk(false);
    else if (act === 'x-again') { XT = null; render(); }
    else if (act === 'o-go') oStart();
    else if (act === 'o-stop') oFinish();
    else if (act === 'o-flip') { OV.flipped = !OV.flipped; render(); }
    else if (act === 'o-yes') oAnswer(true);
    else if (act === 'o-no') oAnswer(false);
    else if (act === 'o-next') { const c = OV.choice; if (!c || !c.picked) return; const ok = c.picked === OI.get(c.id).g; OV.pos++; OV.choice = null; if (OV.tab === 'drill' && !ok) { OV.deck.splice(Math.min(OV.deck.length, OV.pos + rand(2, 3)), 0, { type: 'grp', id: c.id }); } afterProgress(); const over = OV.tab === 'drill' && (Date.now() - OV.t0) / 1000 >= (OV.drillMin || ORG_MIN) * 60; if (OV.pos >= OV.deck.length || over) oFinish(); else render(); }
    else if (act === 'b-check') buildCheck();
    else if (act === 'b-fix') { const B = OV.build; B.items.forEach(id => { if (B.place[id] !== OI.get(id).g) delete B.place[id]; }); B.checked = false; render(); }
    else if (act === 'b-new') { OV.build = null; render(); }
    else if (act === 'share') { closeModal(); shareLink(); }
    else if (act === 'export') exportFile();
    else if (act === 'import') { closeModal(); importFile(); }
    else if (act === 'import-yes') doImport();
    else if (act === 'print') { closeModal(); nav('print'); setTimeout(() => window.print(), 600); }
    else if (act === 'do-print') window.print();
    else if (act === 'reset') openModal(`<h2>Сбросить прогресс?</h2><p class="muted">Оценки, кармашки, органиграмма, выходные и зачётка вернутся к началу. Это нельзя отменить. Можно сначала сделать «Экспорт».</p><div class="btn-row center"><button class="btn rate bad" data-act="reset-yes">Да, сбросить</button><button class="btn btn-soft" data-close>Отмена</button></div>`);
    else if (act === 'reset-yes') { st = fresh(); save(); SS = null; TV = null; OV = null; PV = null; XT = null; closeModal(); nav('home'); toast('Прогресс сброшен'); }
  });
  function doRate(r) {
    if (!TV) return;
    const n = TV.n;
    if (!TV.revealed && TV.mode === 'recite') return;
    rate(n, r);
    if (SS && SS.cur && SS.cur.n === n) {
      if (r === 'bad') SS.q.splice(Math.min(SS.q.length, SS.pos + 1 + rand(2, 3)), 0, { kind: 'rev', n });
      sessNext();
    } else { TV.revealed = false; TV.mode = 'read'; render(); toast(`${RATE[r]}: ${schedText(n, r)}`); }
  }
  document.addEventListener('change', e => {
    if (e.target.matches('[data-pkfilter]')) { PV.filter = e.target.value; render(); }
    if (e.target.matches('[data-fcfilter]')) { FV.filter = e.target.value; render(); }
  });
  document.addEventListener('input', e => { if (e.target.id === 'xDraft') { st.drafts.exam = e.target.value; save(); } });
  // перетаскивание в «Собери схему»
  document.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('[data-bchip]'); if (c) { e.dataTransfer.setData('text/plain', c.dataset.bchip); e.dataTransfer.effectAllowed = 'move'; } });
  document.addEventListener('dragover', e => { const z = e.target.closest && e.target.closest('[data-bzone]'); if (z) { e.preventDefault(); z.classList.add('over'); } });
  document.addEventListener('dragleave', e => { const z = e.target.closest && e.target.closest('[data-bzone]'); if (z) z.classList.remove('over'); });
  document.addEventListener('drop', e => { const z = e.target.closest && e.target.closest('[data-bzone]'); if (z) { e.preventDefault(); buildPlace(e.dataTransfer.getData('text/plain'), z.dataset.bzone); } });

  document.addEventListener('keydown', e => {
    const key = e.key;
    if (modalOpen()) { if (key === 'Escape' || (key === 'Enter' && !$('[data-act="import-yes"]'))) closeModal(); else if (key === 'Enter') doImport(); return; }
    if (e.target.matches('input, textarea, select')) { if (key === 'Escape') e.target.blur(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const sp = key === ' ';
    if (R.v === 'home' && key === 'Enter') { e.preventDefault(); startSession(); return; }
    if (R.v === 'ticket' && TV) {
      if (['1', '2', '3'].includes(key) && TV.revealed) { doRate(RATE_KEYS[+key - 1]); return; }
      if (sp && !TV.revealed) { e.preventDefault(); TV.revealed = true; render(); return; }
      if (key === 'ч' || key === 'x' || key === 'X' || key === 'Ч') { TV.mode = 'read'; render(); return; }
      if (key === 'о' || key === 'j' || key === 'J' || key === 'О') { TV.mode = 'recite'; TV.revealed = false; render(); return; }
    }
    if (R.v === 'pockets' && PV && PV.deck && PV.pos < PV.deck.length) {
      if (sp) { e.preventDefault(); if (PV.stage === 1) { PV.stage = 2; render(); } return; }
      if (key === '1') return pkAnswer(true); if (key === '2') return pkAnswer(false);
    }
    if (R.v === 'facts' && FV.deck && FV.pos < FV.deck.length) {
      if (sp) { e.preventDefault(); FV.flipped = !FV.flipped; render(); return; }
      if (key === '1') return fcAnswer(true); if (key === '2') return fcAnswer(false);
    }
    if (R.v === 'org' && OV && OV.deck && OV.pos < OV.deck.length) {
      const it = OV.deck[OV.pos];
      if (it.type === 'grp') { if (key === 'Enter' && OV.choice && OV.choice.picked) { e.preventDefault(); $('[data-act="o-next"]')?.click(); } return; }
      if (sp) { e.preventDefault(); OV.flipped = !OV.flipped; render(); return; }
      if (OV.flipped && key === '1') return oAnswer(true); if (OV.flipped && key === '2') return oAnswer(false);
    }
    if (R.v === 'exam' && XT) {
      if (key === 'Enter') { e.preventDefault(); if (XT.phase === 'ball') $('[data-act="ball"]')?.click(); else if (XT.phase === 'prep') xAnswer(); else if (XT.phase === 'answer') xPockets(); return; }
      if (XT.phase === 'pockets') { if (sp && !XT.pkOpen) { e.preventDefault(); XT.pkOpen = true; render(); } else if (XT.pkOpen && key === '1') xPk(true); else if (XT.pkOpen && key === '2') xPk(false); return; }
    }
    if (key === 'Escape' && R.v !== 'home') { if (SS) return; history.back(); }
  });
  window.addEventListener('hashchange', () => { if (location.hash.startsWith('#p=')) checkHashImport(); else route(); });
  window.addEventListener('resize', () => { if (R.v === 'org') fitChart(); });
  window.addEventListener('beforeprint', () => { if (R.v !== 'print') { nav('print'); } });

  // запуск
  (async () => {
    if (!(await checkHashImport())) route(); else route();
    ensureDay(today());
  })();

  window.__mo = { get st() { return st; }, get SS() { return SS; }, plan, projection, newQuota, dueList, nextStudyDay, rate, zachteno, orgMastery, streak, startSession, nav, pack, unpack, T, ORG };
})();
