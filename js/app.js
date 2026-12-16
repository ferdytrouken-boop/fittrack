// FitTrack — aplicación principal
import * as db from './db.js';
import { TYPES, TYPE_ORDER, MUSCLES, MUSCLE_BY_ID, STATUS, ABS_TIP, TYPE_TIPS } from './catalog.js';
import { icon } from './icons.js';
import { openSheet, toast, ask } from './ui.js';
import { newActivity, editActivity } from './form.js';
import { stackedBars, simpleBars, ring, lineChart } from './charts.js';
import {
  today, addDays, weekStart, weekDays, isoWeek, diffDays, dow, dayNum, monShort, monthLabel,
  fmtDate, fmtDateLong, relDay, fmtMin, fmtHours, fmtHM, fmtHMS, paceSec, fmtPace, fmtNum, num, esc, fromISO, toISO, nearestFriday, dowLong, APP_VERSION,
} from './utils.js';

const app = document.getElementById('app');
const state = {
  view: db.prefs.get('view', 'home'),
  planWeek: weekStart(today()),
  histType: 'all',
  histAll: false,
  histGroup: 'month',
  period: '4w',
};

// ── Helpers de datos ─────────────────────────────────────────
const byDate = (a, b) => a.date.localeCompare(b.date) || (a.created_at || '').localeCompare(b.created_at || '');
const done = () => db.all().filter(a => a.status === 'done');
const sum = (arr, f) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);

function summary(a) {
  const d = a.data || {};
  switch (a.type) {
    case 'gym': {
      const m = (d.muscles || []).map(id => MUSCLE_BY_ID[id]?.label).filter(Boolean);
      const parts = [d.routine, m.join(' · ')].filter(Boolean);
      if (d.exercises?.length) parts.push(`${d.exercises.length} ejercicios`);
      return parts.join(' — ') || 'Sin grupos seleccionados';
    }
    case 'abs':
      return [d.sets && `${d.sets} series`, d.reps].filter(Boolean).join(' · ') || 'Tabla de abdominales';
    case 'running': {
      const p = paceSec(d.time_sec, d.km);
      return [d.km && `${fmtNum(d.km, 2)} km`, d.time_sec && fmtHMS(d.time_sec), p && fmtPace(p), d.kind].filter(Boolean).join(' · ') || 'Carrera';
    }
    case 'cycling': {
      const sp = d.time_sec && d.km ? d.km / (d.time_sec / 3600) : null;
      return [d.km && `${fmtNum(d.km, 1)} km`, d.time_sec && fmtHMS(d.time_sec), sp && `${fmtNum(sp)} km/h`, d.kind].filter(Boolean).join(' · ') || 'Salida en bici';
    }
    case 'walking':
      return [d.km && `${fmtNum(d.km, 2)} km`, d.time_sec && fmtHMS(d.time_sec), d.steps && `${fmtNum(d.steps, 0)} pasos`, d.kind].filter(Boolean).join(' · ') || 'Caminata';
    case 'elliptical':
      return [d.resistance != null && `Nivel ${d.resistance}`, d.km && `${fmtNum(d.km, 1)} km equiv.`].filter(Boolean).join(' · ') || 'Sesión en elíptica';
    case 'spinning':
      return [d.ftp && `FTP ${d.ftp} W`, d.km && `${fmtNum(d.km)} km`, d.avg_power && `${d.avg_power} W med.`].filter(Boolean).join(' · ') || 'Sesión';
    case 'football':
      return [d.format, d.result, d.score, d.goals != null && `${d.goals} gol${d.goals == 1 ? '' : 'es'}`].filter(Boolean).join(' · ') || 'Partido';
    default:
      return [d.name, d.km && `${fmtNum(d.km)} km`].filter(Boolean).join(' · ') || 'Actividad';
  }
}
const title = a => (a.type === 'other' && a.data?.name) ? a.data.name : TYPES[a.type].label;

function card(a, { showDate = false, action = true } = {}) {
  return `<button class="act-card t-${a.type} st-${a.status}" data-open="${a.id}">
    ${showDate ? `<span class="act-date"><b>${dayNum(a.date)}</b><small>${dow(a.date)}</small></span>` : ''}
    <span class="act-ic">${icon(a.type)}</span>
    <span class="act-body"><b>${esc(title(a))}</b><small>${esc(summary(a))}</small></span>
    <span class="act-meta">${a.duration_min ? `<b>${fmtMin(a.duration_min)}</b>` : ''}
      ${a.status !== 'done' ? `<em class="badge ${a.status}">${STATUS[a.status]}</em>` : ''}</span>
    ${action && a.status === 'planned' && a.date <= today() ? `<span class="act-cta" data-complete="${a.id}">${icon('check')}</span>` : ''}
  </button>`;
}
const EMPTY_ILLO = `<svg class="empty-illo" viewBox="0 0 120 90" aria-hidden="true">
  <ellipse class="ei-shadow" cx="60" cy="78" rx="26" ry="5"/>
  <circle class="ei-body" cx="60" cy="48" r="26"/>
  <path class="ei-eye" d="M48 47q3 4 6 0"/>
  <path class="ei-eye" d="M66 47q3 4 6 0"/>
  <path class="ei-mouth" d="M52 60q8 6 16 0"/>
  <path class="ei-z ez1" d="M84 22h9l-9 10h9"/>
  <path class="ei-z ez2" d="M94 14h6l-6 7h6"/>
</svg>`;
const empty = (txt, cta = '') => `<div class="empty">${EMPTY_ILLO}<p>${txt}</p>${cta}</div>`;

// ── Cabecera y navegación ───────────────────────────────────
const NAV = [
  ['home', 'Hoy', 'home'],
  ['plan', 'Plan', 'calendar'],
  ['history', 'Historial', 'history'],
  ['stats', 'Estadísticas', 'stats'],
];
function syncBadge() {
  if (!db.remoteConfigured) return '';
  if (!db.currentUser()) return '';
  const pend = db.pendingCount();
  const off = !navigator.onLine || !db.isRemote();
  return `<button class="sync ${off || pend ? 'warn' : ''}" data-action="sync" title="Sincronizar">
    ${icon(off ? 'cloudOff' : 'cloud')}${pend ? `<small>${pend}</small>` : ''}</button>`;
}

function render() {
  const views = { home: viewHome, plan: viewPlan, history: viewHistory, stats: viewStats };
  const titles = { home: 'Hoy', plan: 'Planificación', history: 'Historial', stats: 'Estadísticas' };
  app.innerHTML = `
    <header class="topbar">
      <div class="brand"><span class="logo">${icon('bolt')}</span><span>FIT<b>TRACK</b></span><span class="ver-badge">v${APP_VERSION}</span></div>
      <h1 class="view-title">${titles[state.view]}</h1>
      <div class="top-actions">${syncBadge()}
        <button class="icon-btn" data-action="settings" aria-label="Ajustes">${icon('settings')}</button></div>
    </header>
    <main class="view view-${state.view}">${views[state.view]()}</main>
    <button class="fab" data-action="add" aria-label="Añadir actividad">${icon('plus')}</button>
    <nav class="tabbar">
      ${NAV.map(([id, lbl, ic]) => `<button class="${state.view === id ? 'on' : ''}" data-nav="${id}">${icon(ic)}<span>${lbl}</span></button>`).join('')}
    </nav>`;
}

// ── Mascota / entrenador virtual ────────────────────────────
// Frases de ánimo variadas. Sin IA: se elige una de forma estable según el
// día (misma frase todo el día, cambia al siguiente), para que no se note
// "aleatorio" al re-renderizar la pantalla.
const COACH_PHRASES = [
  'Cada sesión cuenta, aunque sea corta. ¡Vamos!',
  'Lo difícil ya lo hiciste: decidir moverte hoy.',
  'Tu yo de dentro de un mes te lo va a agradecer.',
  'No hace falta un día perfecto, con uno decente vale.',
  'Un poco de hoy es mejor que mucho de "mañana empiezo".',
  'La constancia gana siempre a la intensidad.',
  'Estás más cerca de tu objetivo que ayer.',
  'Si no tienes ganas, empieza 5 minutos y luego decides.',
];
function pickStable(pool, seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return pool[h % pool.length];
}

function tipFor(a) {
  if (a.type === 'gym' && a.data?.muscles?.length) return MUSCLE_BY_ID[a.data.muscles[0]]?.tip;
  if (a.type === 'abs') return ABS_TIP;
  return TYPE_TIPS[a.type];
}

// "los lunes", "los miércoles", "los sábados"... (los días que ya acaban en "s" no cambian en plural)
const pluralDow = t => { const d = dowLong(t); return d.endsWith('s') ? d : d + 's'; };

// ¿Qué sueles meter este día de la semana? (mismo tipo, o mismo grupo muscular si es Gimnasio),
// con al menos 2 precedentes. Sirve para ayudar a planificar, no sólo para animar.
function weekdaySuggestion(all, t) {
  const dowOf = a => (fromISO(a.date).getDay() + 6) % 7;
  const todayDow = (fromISO(t).getDay() + 6) % 7;
  const onThisDow = all.filter(a => a.status !== 'skipped' && a.date < t && dowOf(a) === todayDow);
  if (onThisDow.length < 2) return null;
  const counts = {};
  onThisDow.forEach(a => {
    const key = a.type === 'gym' && a.data?.muscles?.length ? `gym:${a.data.muscles[0]}` : a.type;
    counts[key] = (counts[key] || 0) + 1;
  });
  const [topKey, topCount] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  if (topCount < 2) return null;
  if (topKey.startsWith('gym:')) {
    const mid = topKey.slice(4), m = MUSCLE_BY_ID[mid];
    if (!m) return null;
    return { type: 'gym', muscle: mid, label: `gimnasio (${m.label.toLowerCase()})`, tip: m.tip };
  }
  if (!TYPES[topKey]) return null;
  return { type: topKey, label: TYPES[topKey].label.toLowerCase(), tip: tipFor({ type: topKey }) };
}

// Para los próximos `days` días (sin contar hoy): si ese día no tiene ya algo
// metido, y hay un patrón claro para ese día de la semana, lo proponemos.
// Así el entrenador puede "rellenar" la semana que viene de un tirón, no solo hoy.
function weekAheadPlan(all, t, days = 7) {
  const out = [];
  for (let i = 1; i <= days; i++) {
    const d = addDays(t, i);
    if (all.some(a => a.date === d && a.status !== 'skipped')) continue;
    const sug = weekdaySuggestion(all, d);
    if (sug) out.push({ date: d, type: sug.type, muscle: sug.muscle, label: sug.label });
  }
  return out;
}

function coachMessage(t, all) {
  // 1) Lo que toca HOY, sea cual sea el deporte: sugerir su vídeo correspondiente
  const todays = all.find(a => a.date === t && a.status !== 'skipped');
  if (todays) {
    const tip = tipFor(todays);
    const label = todays.type === 'gym' && tip ? MUSCLE_BY_ID[todays.data.muscles[0]].label.toLowerCase() : TYPES[todays.type].label.toLowerCase();
    if (tip) return { text: `Hoy toca ${label}. Si quieres repasar la técnica: ${tip.exercise}.`, tip };
    return { text: `Hoy toca ${label}. ¡A por ello!` };
  }

  // 2) Nada hoy todavía: si sueles meter algo concreto este día de la semana, ofrecer planificarlo ya mismo
  const sug = weekdaySuggestion(all, t);
  if (sug) {
    return {
      text: `Los ${pluralDow(t)} sueles meter ${sug.label}. ¿Lo planificamos para hoy?`,
      tip: sug.tip,
      quickPlan: { type: sug.type, muscle: sug.muscle },
    };
  }

  // 3) El grupo muscular más abandonado (si ya has entrenado gimnasio alguna vez) — también planificable
  const gymsDone = all.filter(a => a.type === 'gym' && a.status === 'done' && a.data?.muscles?.length);
  if (gymsDone.length) {
    const rows = MUSCLES.map(m => {
      const last = gymsDone.filter(a => a.data.muscles.includes(m.id)).map(a => a.date).sort().pop();
      return { m, ago: last ? diffDays(last, t) : Infinity };
    }).sort((a, b) => b.ago - a.ago);
    const neglected = rows[0];
    if (neglected.ago === Infinity || neglected.ago > 9) {
      const txt = neglected.ago === Infinity
        ? `Aún no le has metido a ${neglected.m.label.toLowerCase()}. ¿Lo planificamos para hoy?`
        : `Llevas ${neglected.ago} días sin entrenar ${neglected.m.label.toLowerCase()}. ¿Lo planificamos para hoy?`;
      return { text: txt, tip: neglected.m.tip, quickPlan: { type: 'gym', muscle: neglected.m.id } };
    }
  }

  // 4) Nada planificado el resto de la semana
  const ws = weekStart(t), we = addDays(ws, 6);
  const restWeek = all.filter(a => a.date >= t && a.date <= we && a.status === 'planned');
  if (!restWeek.length) return { text: 'Esta semana todavía no tienes nada planificado — organiza algo en la pestaña Plan.' };

  // 5) Frase de ánimo general, estable para hoy
  return { text: pickStable(COACH_PHRASES, t) };
}

function coachCard() {
  const t = today(), all = db.all();
  const msg = coachMessage(t, all);
  const qp = msg.quickPlan;
  const weekPlan = weekAheadPlan(all, t);
  return `<section class="coach">
    <div class="mascot" aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <g class="m-bob">
          <circle class="m-body" cx="60" cy="68" r="36"/>
          <path class="m-bolt" d="M66 36L52 62h11L58 90l24-34H70l10-20z"/>
          <circle class="m-eye" cx="45" cy="64" r="5"/>
          <circle class="m-eye" cx="73" cy="64" r="5"/>
          <path class="m-mouth" d="M48 80q11 10 22 0"/>
          <path class="m-arm" d="M93 72q13-8 7-24"/>
        </g>
        <path class="m-spark s1" d="M10 26l3.6 8.4L22 38l-8.4 3.6L10 50l-3.6-8.4L-2 38l8.4-3.6z"/>
        <path class="m-spark s2" d="M104 92l2.7 6.3L113 101l-6.3 2.7L104 110l-2.7-6.3L95 101l6.3-2.7z"/>
        <path class="m-spark s3" d="M96 18l2 4.8L103 25l-5 2.2L96 32l-2-4.8L89 25l5-2.2z"/>
      </svg>
    </div>
    <div class="speech">
      <p>${esc(msg.text)}</p>
      <div class="speech-actions">
        ${msg.tip ? `<a class="btn ghost sm" href="${esc(msg.tip.url)}" target="_blank" rel="noopener noreferrer">${icon('play')} "${esc(msg.tip.exercise)}" en YouTube</a>` : ''}
        ${qp ? `<button type="button" class="btn primary sm" data-action="quickplan" data-qp-type="${esc(qp.type)}" data-qp-muscle="${esc(qp.muscle || '')}">${icon('plus')} Planificarlo</button>` : ''}
      </div>
      ${weekPlan.length >= 2 ? `
        <p class="coach-sub">La semana que viene puedo dejártela lista: ${weekPlan.map(w => `${dow(w.date)} ${w.label}`).join(', ')}.</p>
        <button type="button" class="btn ghost sm" data-action="planweek" data-plan="${esc(JSON.stringify(weekPlan))}">${icon('calendar')} Planificar la semana</button>` : ''}
    </div>
  </section>`;
}

// ── Vista: HOY ──────────────────────────────────────────────
function viewHome() {
  const t = today();
  const all = db.all();
  const todays = all.filter(a => a.date === t && a.status !== 'skipped').sort(byDate);
  const ws = weekStart(t), we = addDays(ws, 6);
  const week = all.filter(a => a.date >= ws && a.date <= we);
  const wDone = week.filter(a => a.status === 'done');
  const wTotal = week.filter(a => a.status !== 'skipped').length;
  const wMin = sum(wDone, a => a.duration_min);
  const wKm = sum(wDone.filter(a => a.type === 'running'), a => a.data?.km);
  const lastFriday = nearestFriday(t);
  const weighedFriday = db.allWeights().some(w => w.date === lastFriday);
  const overdue = all.filter(a => a.status === 'planned' && a.date < t).sort(byDate);
  const upcoming = all.filter(a => a.status === 'planned' && a.date > t && a.date <= addDays(t, 14)).sort(byDate).slice(0, 5);
  const name = db.prefs.get('name', '');

  // Racha de días activos
  const activeDays = new Set(done().map(a => a.date));
  let streak = 0, d = activeDays.has(t) ? t : addDays(t, -1);
  while (activeDays.has(d)) { streak++; d = addDays(d, -1); }

  const dots = weekDays(ws).map(day => {
    const acts = week.filter(a => a.date === day && a.status !== 'skipped');
    const top = acts.find(a => a.status === 'done') || acts[0];
    return `<div class="wd ${day === t ? 'today' : ''}">
      <small>${dow(day).charAt(0)}</small>
      <span class="dot ${top ? `t-${top.type} ${top.status}` : ''}">${top ? icon(top.type) : ''}</span></div>`;
  }).join('');

  return `
    <section class="hero">
      <svg class="hero-blobs" viewBox="0 0 300 180" aria-hidden="true" preserveAspectRatio="none">
        <circle class="blob b1" cx="250" cy="10" r="70"/>
        <circle class="blob b2" cx="40" cy="170" r="55"/>
        <circle class="blob b3" cx="290" cy="150" r="40"/>
      </svg>
      <div class="hero-drift" aria-hidden="true">
        <span class="hd i1">${icon('gym', 'lg')}</span>
        <span class="hd i2">${icon('running', 'lg')}</span>
        <span class="hd i3">${icon('cycling', 'lg')}</span>
      </div>
      <p class="hero-date">${fmtDateLong(t)}</p>
      <h2 class="hero-title">${name ? `¡Vamos, ${esc(name)}!` : '¡A por el día!'}</h2>
      <div class="hero-stats">
        ${ring(wTotal ? wDone.length / wTotal : 0, { label: `${wDone.length}/${wTotal || 0}`, sub: 'semana' })}
        <div class="kpis">
          <div class="kpi">${icon('clock')}<b>${fmtMin(wMin)}</b><small>esta semana</small></div>
          <div class="kpi">${icon('route')}<b>${fmtNum(wKm)} km</b><small>corriendo</small></div>
          <div class="kpi ${streak ? 'kpi-lit' : ''}">${icon('flame')}<b>${streak} ${streak === 1 ? 'día' : 'días'}</b><small>de racha</small></div>
        </div>
      </div>
      <div class="week-dots">${dots}</div>
    </section>

    ${coachCard()}

    ${!weighedFriday ? `<section class="block warn-block t-weight">
      <h3>${icon('scale')} Pésate este viernes</h3>
      <p class="muted">Aún no tienes el peso de esta semana (${fmtDate(lastFriday)}). Apúntalo para llevar el seguimiento.</p>
      <button class="btn ghost sm" data-action="weight" data-weight-date="${lastFriday}">${icon('scale')} Registrar peso</button>
    </section>` : ''}

    ${overdue.length ? `<section class="block warn-block">
      <h3>Pendientes de registrar <span class="count">${overdue.length}</span></h3>
      <p class="muted">Actividades planificadas que ya han pasado. Toca ✓ para completarlas o ábrelas para marcarlas como no realizadas.</p>
      <div class="list">${overdue.slice(0, 5).map(a => card(a, { showDate: true })).join('')}</div></section>` : ''}

    <section class="block">
      <h3>Hoy</h3>
      <div class="list">${todays.length ? todays.map(a => card(a)).join('') :
        empty('Nada planificado para hoy. ¿Día de descanso o toca moverse?',
          `<button class="btn primary sm" data-action="add">${icon('plus')} Registrar actividad</button>`)}</div>
    </section>

    <section class="block">
      <div class="block-head"><h3>Próximos días</h3><button class="link" data-nav="plan">Ver plan ${icon('right')}</button></div>
      <div class="list">${upcoming.length ? upcoming.map(a => card(a, { showDate: true })).join('') :
        empty('No tienes nada planificado. Organiza tus próximas semanas en la pestaña Plan.')}</div>
    </section>`;
}

// ── Vista: PLAN ─────────────────────────────────────────────
function viewPlan() {
  const ws = state.planWeek, days = weekDays(ws), we = days[6], t = today();
  const all = db.all();
  const week = all.filter(a => a.date >= ws && a.date <= we);
  const planned = week.filter(a => a.status === 'planned');
  const plannedMin = sum(week.filter(a => a.status !== 'skipped'), a => a.duration_min);
  const label = `${dayNum(ws)} ${monShort(ws)} – ${dayNum(we)} ${monShort(we)}`;
  const rel = diffDays(weekStart(t), ws) / 7;
  const relTxt = rel === 0 ? 'Esta semana' : rel === 1 ? 'Semana que viene' : rel === -1 ? 'Semana pasada' : rel > 0 ? `Dentro de ${rel} semanas` : `Hace ${-rel} semanas`;

  return `
    <section class="week-nav">
      <button class="icon-btn" data-week="-1" aria-label="Semana anterior">${icon('left')}</button>
      <div class="week-lbl"><small>${relTxt} · S${isoWeek(ws)}</small><b>${label}</b></div>
      <button class="icon-btn" data-week="1" aria-label="Semana siguiente">${icon('right')}</button>
    </section>
    <div class="week-summary">
      <span><b>${week.filter(a => a.status !== 'skipped').length}</b> actividades</span>
      <span><b>${fmtMin(plannedMin)}</b> previstos</span>
      ${rel !== 0 ? `<button class="link" data-week="0">Hoy</button>` : ''}
    </div>
    <section class="days">
      ${days.map(day => {
        const acts = week.filter(a => a.date === day).sort(byDate);
        return `<div class="day ${day === t ? 'today' : ''} ${day < t ? 'past' : ''}">
          <div class="day-head">
            <div class="day-lbl"><b>${dow(day)}</b><span>${dayNum(day)}</span></div>
            <div class="day-acts">${acts.map(a => `
              <button class="pill-act t-${a.type} st-${a.status}" data-open="${a.id}">
                ${icon(a.type)}<span>${esc(title(a))}${a.duration_min ? ` · ${a.duration_min}'` : ''}</span>
                ${a.status === 'done' ? `<i class="ok">${icon('check')}</i>` : ''}
              </button>`).join('') || '<span class="rest">Descanso</span>'}</div>
            <button class="icon-btn add-day" data-add-day="${day}" aria-label="Añadir">${icon('plus')}</button>
          </div></div>`;
      }).join('')}
    </section>
    <section class="block plan-tools">
      <h3>Herramientas del plan</h3>
      <p class="muted">Copia las actividades de esta semana como plan a semanas siguientes (útil para rutinas fijas como el fútbol semanal). Después puedes modificar cualquier día.</p>
      <div class="btn-row">
        <button class="btn ghost" data-copy="1" ${week.length ? '' : 'disabled'}>${icon('copy')} A la semana siguiente</button>
        <button class="btn ghost" data-copy="4" ${week.length ? '' : 'disabled'}>${icon('copy')} A las próximas 4</button>
      </div>
      ${planned.length ? `<button class="btn ghost danger-txt" data-clear-week>${icon('trash')} Borrar lo planificado de esta semana</button>` : ''}
    </section>`;
}

function planData(a) {
  const d = a.data || {};
  const keep = {
    gym: ['muscles', 'routine', 'exercises'], abs: ['sets', 'reps'], running: ['kind', 'km'], cycling: ['kind', 'km'],
    walking: ['kind'], elliptical: ['resistance'], spinning: ['ftp'], football: ['format'], other: ['name'],
  }[a.type] || [];
  return Object.fromEntries(keep.filter(k => d[k] != null).map(k => [k, d[k]]));
}
async function copyWeek(n) {
  const ws = state.planWeek, we = addDays(ws, 6);
  const src = db.all().filter(a => a.date >= ws && a.date <= we && a.status !== 'skipped');
  const out = [];
  for (let w = 1; w <= n; w++) {
    src.forEach(a => {
      const date = addDays(a.date, 7 * w);
      const exists = db.all().some(x => x.date === date && x.type === a.type);
      if (!exists) out.push({ type: a.type, status: 'planned', date, duration_min: a.duration_min, data: planData(a), notes: null });
    });
  }
  if (!out.length) return toast('Esas semanas ya tienen esas actividades', 'info');
  await db.saveMany(out);
  toast(`${out.length} actividades planificadas`);
}

// ── Vista: HISTORIAL ────────────────────────────────────────
function viewHistory() {
  let list = db.all().filter(a => state.histAll ? a.date <= today() : a.status === 'done');
  if (state.histType !== 'all') list = list.filter(a => a.type === state.histType);
  list.sort((a, b) => byDate(b, a));

  const byWeek = state.histGroup === 'week';
  const groups = {};
  list.forEach(a => (groups[byWeek ? weekStart(a.date) : a.date.slice(0, 7)] ||= []).push(a));
  const groupLabel = key => {
    if (!byWeek) return monthLabel(key);
    const we = addDays(key, 6);
    return `Semana ${isoWeek(key)} · ${dayNum(key)} ${monShort(key)} – ${dayNum(we)} ${monShort(we)}`;
  };

  const chips = ['all', ...TYPE_ORDER].map(t => `<button class="fchip ${state.histType === t ? 'on' : ''} ${t !== 'all' ? 't-' + t : ''}" data-htype="${t}">
    ${t === 'all' ? 'Todas' : icon(t) + TYPES[t].short}</button>`).join('');

  return `
    <div class="filters">${chips}</div>
    <div class="seg seg-plain seg-2">
      <label><input type="radio" name="histgroup" value="month" ${!byWeek ? 'checked' : ''}><span>Por mes</span></label>
      <label><input type="radio" name="histgroup" value="week" ${byWeek ? 'checked' : ''}><span>Por semana</span></label>
    </div>
    <label class="toggle"><input type="checkbox" data-hall ${state.histAll ? 'checked' : ''}><span></span> Incluir planificadas y no realizadas</label>
    ${Object.keys(groups).length ? Object.entries(groups).map(([key, acts]) => {
      const dn = acts.filter(a => a.status === 'done');
      const km = sum(dn, a => ['running', 'cycling', 'walking', 'spinning', 'other'].includes(a.type) ? a.data?.km : 0);
      return `<section class="month">
        <div class="month-head"><h3>${groupLabel(key)}</h3>
          <span>${dn.length} ses. · ${fmtHours(sum(dn, a => a.duration_min))}${km ? ` · ${fmtNum(km, 0)} km` : ''}</span></div>
        <div class="list">${acts.map(a => card(a, { showDate: true, action: false })).join('')}</div>
      </section>`;
    }).join('') : empty('Aún no hay actividades registradas. Pulsa + para añadir la primera.')}`;
}

// ── Vista: ESTADÍSTICAS ─────────────────────────────────────
const PERIODS = { '4w': ['4 semanas', 28], '3m': ['3 meses', 91], '12m': ['12 meses', 365], all: ['Todo', null] };

function viewStats() {
  const t = today();
  const [, days] = PERIODS[state.period];
  const all = done();
  const first = all.length ? all.map(a => a.date).sort()[0] : t;
  const from = days ? addDays(t, -days + 1) : first;
  const list = all.filter(a => a.date >= from && a.date <= t);

  const totalMin = sum(list, a => a.duration_min);
  const activeDays = new Set(list.map(a => a.date)).size;
  const byType = TYPE_ORDER.map(tp => {
    const l = list.filter(a => a.type === tp);
    return { tp, n: l.length, min: sum(l, a => a.duration_min) };
  }).filter(x => x.n);
  const maxMin = Math.max(1, ...byType.map(x => x.min));

  // Serie temporal: semanas (≤ 3 meses) o meses
  const monthly = !days || days > 100;
  let buckets = [];
  if (!monthly) {
    const nW = Math.ceil(days / 7);
    for (let i = nW - 1; i >= 0; i--) {
      const ws = addDays(weekStart(t), -7 * i), we = addDays(ws, 6);
      const parts = {};
      list.filter(a => a.date >= ws && a.date <= we).forEach(a => parts[a.type] = (parts[a.type] || 0) + (a.duration_min || 0));
      buckets.push({ label: `S${isoWeek(ws)}`, parts, ws, we });
    }
  } else {
    const start = fromISO(from); start.setDate(1);
    const end = fromISO(t);
    for (let d = new Date(start); d <= end; d.setMonth(d.getMonth() + 1)) {
      const ym = toISO(d).slice(0, 7);
      const parts = {};
      list.filter(a => a.date.startsWith(ym)).forEach(a => parts[a.type] = (parts[a.type] || 0) + (a.duration_min || 0));
      buckets.push({ label: monShort(ym + '-01'), parts, ym });
    }
  }
  const inBucket = (a, b) => b.ym ? a.date.startsWith(b.ym) : a.date >= b.ws && a.date <= b.we;

  // Running
  const runs = list.filter(a => a.type === 'running' && a.data?.km);
  const runKm = sum(runs, a => a.data.km), runSec = sum(runs, a => a.data.time_sec);
  const paced = runs.filter(a => a.data.time_sec);
  const best = paced.length ? paced.reduce((b, a) => paceSec(a.data.time_sec, a.data.km) < paceSec(b.data.time_sec, b.data.km) ? a : b) : null;
  const longest = runs.length ? runs.reduce((b, a) => a.data.km > b.data.km ? a : b) : null;
  const kmSeries = buckets.map(b => +sum(runs.filter(a => inBucket(a, b)), a => a.data.km).toFixed(1));

  // Bicicleta
  const rides = list.filter(a => a.type === 'cycling' && a.data?.km);
  const rideKm = sum(rides, a => a.data.km), rideSec = sum(rides, a => a.data.time_sec);
  const longestRide = rides.length ? rides.reduce((b, a) => a.data.km > b.data.km ? a : b) : null;
  const kmSeriesBike = buckets.map(b => +sum(rides.filter(a => inBucket(a, b)), a => a.data.km).toFixed(1));

  // Caminata
  const walks = list.filter(a => a.type === 'walking');
  const walkKm = sum(walks.filter(a => a.data?.km), a => a.data.km);
  const walkSteps = sum(walks, a => a.data?.steps);

  // Elíptica
  const ellipses = list.filter(a => a.type === 'elliptical');
  const ellipRes = ellipses.filter(a => a.data?.resistance);

  // Spinning
  const spins = list.filter(a => a.type === 'spinning');
  const ftps = spins.filter(a => a.data?.ftp).sort(byDate);

  // Fútbol
  const games = list.filter(a => a.type === 'football');
  const res = r => games.filter(a => a.data?.result === r).length;
  // Gimnasio: grupos musculares
  const gyms = all.filter(a => a.type === 'gym');
  const muscleRows = MUSCLES.map(m => {
    const hits = list.filter(a => a.type === 'gym' && a.data?.muscles?.includes(m.id)).length;
    const last = gyms.filter(a => a.data?.muscles?.includes(m.id)).map(a => a.date).sort().pop();
    return { m, hits, last };
  });
  const maxHits = Math.max(1, ...muscleRows.map(r => r.hits));

  return `
    <div class="filters">${Object.entries(PERIODS).map(([k, [l]]) => `<button class="fchip ${state.period === k ? 'on' : ''}" data-period="${k}">${l}</button>`).join('')}</div>

    <section class="kpi-grid">
      <div class="kpi-card"><small>Sesiones</small><b>${list.length}</b></div>
      <div class="kpi-card"><small>Tiempo total</small><b>${fmtHours(totalMin)}</b></div>
      <div class="kpi-card"><small>Días activos</small><b>${activeDays}</b></div>
      <div class="kpi-card"><small>Media / sesión</small><b>${list.length ? Math.round(totalMin / list.length) + "'" : '—'}</b></div>
    </section>

    ${(() => {
      const wlist = db.allWeights().filter(w => w.date >= from && w.date <= t).sort((a, b) => a.date.localeCompare(b.date));
      if (!wlist.length) return '';
      const cur = wlist[wlist.length - 1], delta = wlist.length > 1 ? cur.weight_kg - wlist[0].weight_kg : null;
      return `<section class="block sport t-weight">
        <h3>${icon('scale')} Peso corporal</h3>
        <div class="stat-grid">
          <div><small>Peso actual</small><b>${fmtNum(cur.weight_kg, 1)} kg</b><em>${fmtDate(cur.date)}</em></div>
          <div><small>Registros</small><b>${wlist.length}</b></div>
          <div><small>Cambio en el periodo</small><b class="wdelta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}">${delta != null ? `${delta > 0 ? '+' : ''}${fmtNum(delta, 1)} kg` : '—'}</b></div>
        </div>
        ${lineChart(wlist.map(w => ({ label: `${dayNum(w.date)}/${monShort(w.date)}`, value: w.weight_kg })), { fmt: v => fmtNum(v, 1) + ' kg' })}
        <button class="btn ghost sm" data-action="weight">${icon('scale')} Ver y añadir registros</button>
      </section>`;
    })()}

    <section class="block">
      <h3>Tiempo por ${monthly ? 'mes' : 'semana'}</h3>
      ${list.length ? stackedBars(buckets, { fmt: fmtHM }) : empty('Sin datos en este periodo.')}
      <div class="legend">${TYPE_ORDER.map(tp => `<span class="t-${tp}"><i></i>${TYPES[tp].short}</span>`).join('')}</div>
    </section>

    ${byType.length ? `<section class="block">
      <h3>Reparto por actividad</h3>
      ${byType.map(x => `<div class="hbar t-${x.tp}">
        <span class="hbar-ic">${icon(x.tp)}</span>
        <div class="hbar-main"><div class="hbar-top"><b>${TYPES[x.tp].label}</b><span>${x.n} ses. · ${fmtHours(x.min)}</span></div>
          <div class="hbar-track"><i style="width:${x.min / maxMin * 100}%"></i></div></div></div>`).join('')}
    </section>` : ''}

    <section class="block sport t-running">
      <h3>${icon('running')} Running</h3>
      ${runs.length ? `
      <div class="stat-grid">
        <div><small>Distancia</small><b>${fmtNum(runKm)} km</b></div>
        <div><small>Carreras</small><b>${runs.length}</b></div>
        <div><small>Ritmo medio</small><b>${fmtPace(paceSec(runSec, sum(paced, a => a.data.km)))}</b></div>
        <div><small>Tiempo</small><b>${fmtHMS(runSec)}</b></div>
        <div><small>Mejor ritmo</small><b>${best ? fmtPace(paceSec(best.data.time_sec, best.data.km)) : '—'}</b><em>${best ? fmtDate(best.date) : ''}</em></div>
        <div><small>Más larga</small><b>${longest ? fmtNum(longest.data.km, 2) + ' km' : '—'}</b><em>${longest ? fmtDate(longest.date) : ''}</em></div>
      </div>
      <p class="chart-title">Km por ${monthly ? 'mes' : 'semana'}</p>
      ${simpleBars(kmSeries, buckets.map(b => b.label), { color: 'var(--c-run)', fmt: v => fmtNum(v, v >= 100 ? 0 : 1) })}` : empty('Sin carreras en este periodo.')}
    </section>

    <section class="block sport t-cycling">
      <h3>${icon('cycling')} Bicicleta</h3>
      ${rides.length ? `
      <div class="stat-grid">
        <div><small>Distancia</small><b>${fmtNum(rideKm)} km</b></div>
        <div><small>Salidas</small><b>${rides.length}</b></div>
        <div><small>Velocidad media</small><b>${rideSec ? fmtNum(rideKm / (rideSec / 3600)) + ' km/h' : '—'}</b></div>
        <div><small>Tiempo</small><b>${fmtHMS(rideSec)}</b></div>
        <div><small>Más larga</small><b>${longestRide ? fmtNum(longestRide.data.km, 1) + ' km' : '—'}</b><em>${longestRide ? fmtDate(longestRide.date) : ''}</em></div>
      </div>
      <p class="chart-title">Km por ${monthly ? 'mes' : 'semana'}</p>
      ${simpleBars(kmSeriesBike, buckets.map(b => b.label), { color: 'var(--c-bike)', fmt: v => fmtNum(v, v >= 100 ? 0 : 1) })}` : empty('Sin salidas en bici en este periodo.')}
    </section>

    <section class="block sport t-walking">
      <h3>${icon('walking')} Caminata</h3>
      ${walks.length ? `<div class="stat-grid">
        <div><small>Caminatas</small><b>${walks.length}</b></div>
        <div><small>Distancia</small><b>${walkKm ? fmtNum(walkKm) + ' km' : '—'}</b></div>
        <div><small>Tiempo</small><b>${fmtHours(sum(walks, a => a.duration_min))}</b></div>
        <div><small>Pasos</small><b>${walkSteps ? fmtNum(walkSteps, 0) : '—'}</b></div>
      </div>` : empty('Sin caminatas en este periodo.')}
    </section>

    <section class="block sport t-elliptical">
      <h3>${icon('elliptical')} Elíptica</h3>
      ${ellipses.length ? `<div class="stat-grid">
        <div><small>Sesiones</small><b>${ellipses.length}</b></div>
        <div><small>Tiempo</small><b>${fmtHours(sum(ellipses, a => a.duration_min))}</b></div>
        <div><small>Nivel medio</small><b>${ellipRes.length ? fmtNum(sum(ellipRes, a => a.data.resistance) / ellipRes.length, 0) : '—'}</b></div>
      </div>` : empty('Sin sesiones de elíptica en este periodo.')}
    </section>

    <section class="block sport t-spinning">
      <h3>${icon('spinning')} Spinning</h3>
      ${spins.length ? `<div class="stat-grid">
        <div><small>Sesiones</small><b>${spins.length}</b></div>
        <div><small>Distancia</small><b>${fmtNum(sum(spins, a => a.data?.km))} km</b></div>
        <div><small>Tiempo</small><b>${fmtHours(sum(spins, a => a.duration_min))}</b></div>
        <div><small>FTP actual</small><b>${ftps.length ? ftps[ftps.length - 1].data.ftp + ' W' : '—'}</b>
          <em>${ftps.length > 1 ? `${ftps[ftps.length - 1].data.ftp - ftps[0].data.ftp >= 0 ? '+' : ''}${ftps[ftps.length - 1].data.ftp - ftps[0].data.ftp} W en el periodo` : ''}</em></div>
      </div>
      ${ftps.length > 1 ? `<p class="chart-title">FTP por sesión</p>${simpleBars(ftps.slice(-12).map(a => a.data.ftp), ftps.slice(-12).map(a => dayNum(a.date) + '/' + (fromISO(a.date).getMonth() + 1)), { color: 'var(--c-spin)' })}` : ''}`
      : empty('Sin sesiones de spinning en este periodo.')}
    </section>

    <section class="block sport t-football">
      <h3>${icon('football')} Fútbol</h3>
      ${games.length ? `<div class="stat-grid">
        <div><small>Partidos</small><b>${games.length}</b></div>
        <div><small>Goles</small><b>${sum(games, a => a.data?.goals)}</b></div>
        <div><small>Asistencias</small><b>${sum(games, a => a.data?.assists)}</b></div>
        <div><small>V · E · D</small><b>${res('Victoria')}·${res('Empate')}·${res('Derrota')}</b></div>
      </div>` : empty('Sin partidos en este periodo.')}
    </section>

    <section class="block sport t-gym">
      <h3>${icon('gym')} Grupos musculares</h3>
      <p class="muted">Sesiones en el periodo y días desde la última vez que entrenaste cada grupo.</p>
      <div class="muscles">
        ${muscleRows.map(r => {
          const ago = r.last ? diffDays(r.last, t) : null;
          return `<div class="mrow ${ago == null ? 'never' : ago > 10 ? 'stale' : ''}">
            <span class="mname">${r.m.label}</span>
            <div class="hbar-track"><i style="width:${r.hits / maxHits * 100}%"></i></div>
            <span class="mhits">${r.hits}</span>
            <span class="mago">${ago == null ? '—' : ago === 0 ? 'hoy' : ago + 'd'}</span></div>`;
        }).join('')}
      </div>
    </section>`;
}

// ── Ajustes ─────────────────────────────────────────────────
function openSettings() {
  const u = db.currentUser();
  const last = db.lastSync();
  const sheet = openSheet(`
    <h2 class="sheet-title">Ajustes</h2>
    <div class="settings">
      <label class="field"><span class="lbl">Tu nombre</span><input name="name" value="${esc(db.prefs.get('name', ''))}" placeholder="Para saludarte"></label>

      <div class="set-card">
        <h4>${icon('cloud')} Base de datos</h4>
        ${!db.remoteConfigured ? `<p class="muted">Modo local: los datos se guardan sólo en este móvil. Configura Supabase en <code>js/config.js</code> para guardarlos en la nube (ver README).</p>`
        : u ? `<p>Conectado como <b>${esc(u.email)}</b></p>
               <p class="muted">Última sincronización: ${last ? new Date(last).toLocaleString('es-ES') : 'nunca'} · Pendientes: ${db.pendingCount()}</p>
               <div class="btn-row"><button class="btn ghost" data-s="sync">${icon('cloud')} Sincronizar</button>
               <button class="btn ghost" data-s="logout">Cerrar sesión</button></div>
               ${db.localItems().length || db.localWeights().length ? `<button class="btn ghost" data-s="migrate">Subir ${db.localItems().length} actividades${db.localWeights().length ? ` y ${db.localWeights().length} registros de peso` : ''} del modo local</button>` : ''}`
        : `<p class="muted">Estás usando el modo local.</p><button class="btn primary" data-s="login">Iniciar sesión / crear cuenta</button>`}
      </div>

      <div class="set-card">
        <h4>${icon('scale')} Peso corporal</h4>
        <p class="muted">${db.allWeights().length ? `${db.allWeights().length} registros guardados.` : 'Aún no has registrado tu peso.'}</p>
        <button class="btn ghost" data-s="weight">${icon('scale')} Llevar seguimiento del peso</button>
      </div>

      <div class="set-card">
        <h4>${icon('copy')} Copia de seguridad</h4>
        <div class="btn-row">
          <button class="btn ghost" data-s="export">Exportar JSON</button>
          <label class="btn ghost">Importar JSON<input type="file" accept="application/json" data-s-import hidden></label>
        </div>
      </div>

      <div class="set-card">
        <h4>${icon('bolt')} Instalar en Android</h4>
        <p class="muted">En Chrome, abre el menú ⋮ → <b>Añadir a pantalla de inicio</b> / <b>Instalar aplicación</b>.</p>
        <button class="btn ghost" data-s="install" ${deferredInstall ? '' : 'hidden'}>Instalar ahora</button>
      </div>
      <p class="muted center">FitTrack v${APP_VERSION} · ${db.all().length} actividades guardadas</p>
    </div>`);

  sheet.el.querySelector('[name=name]').addEventListener('change', e => { db.prefs.set('name', e.target.value.trim()); render(); });
  sheet.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    const a = b.dataset.s;
    if (a === 'sync') { await db.sync(); toast('Sincronizado'); sheet.close(); }
    if (a === 'logout') { if (await ask('¿Cerrar sesión en este dispositivo?')) { await db.signOut(); db.prefs.set('skipAuth', false); sheet.close(); boot(); } }
    if (a === 'login') { db.prefs.set('skipAuth', false); sheet.close(); showAuth(); }
    if (a === 'migrate') {
      const list = db.localItems(), wlist = db.localWeights();
      if (list.length) { await db.saveMany(list.map(x => ({ ...x, id: undefined }))); db.clearLocalItems(); }
      if (wlist.length) { for (const w of wlist) await db.saveWeight({ ...w, id: undefined }); db.clearLocalWeights(); }
      toast(`${list.length} actividades${wlist.length ? ` y ${wlist.length} pesos` : ''} subidos`); sheet.close();
    }
    if (a === 'weight') { sheet.close(); setTimeout(() => openWeightLog(), 300); }
    if (a === 'export') exportJSON();
    if (a === 'install' && deferredInstall) { deferredInstall.prompt(); deferredInstall = null; }
  });
  sheet.el.querySelector('[data-s-import]').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const list = Array.isArray(data) ? data : data.activities;
      const wlist = Array.isArray(data) ? [] : (data.weights || []);
      if (!Array.isArray(list)) throw new Error();
      const ids = new Set(db.all().map(a => a.id));
      const fresh = list.filter(a => a.type && a.date && !ids.has(a.id));
      const wids = new Set(db.allWeights().map(w => w.id));
      const wdates = new Set(db.allWeights().map(w => w.date));
      const freshW = wlist.filter(w => w.date && w.weight_kg && !wids.has(w.id) && !wdates.has(w.date));
      if (await ask(`Se importarán ${fresh.length} actividades${freshW.length ? ` y ${freshW.length} registros de peso` : ''} nuevos. ¿Continuar?`)) {
        db.replaceAll([...db.all(), ...fresh]);
        for (const w of freshW) await db.saveWeight(w);
        toast('Importación completada'); sheet.close();
      }
    } catch { toast('El fichero no es válido', 'info'); }
  });
}

function exportJSON() {
  const blob = new Blob([JSON.stringify({ app: 'FitTrack', exported: new Date().toISOString(), activities: db.all(), weights: db.allWeights() }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `fittrack-${today()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ── Peso corporal ────────────────────────────────────────────
function openWeightLog(prefillDate) {
  const sheet = openSheet('');
  const draw = editing => {
    const list = db.allWeights().slice().sort((a, b) => a.date.localeCompare(b.date)); // asc
    const rows = list.slice().reverse(); // desc para mostrar
    const d = editing || { id: '', date: prefillDate || nearestFriday(), weight_kg: '', notes: '' };
    sheet.el.querySelector('.sheet-body').innerHTML = `
      <h2 class="sheet-title">${icon('scale')} Peso corporal</h2>
      <form class="weight-form">
        <input type="hidden" name="id" value="${esc(d.id || '')}">
        <label class="field"><span class="lbl">Fecha</span><input type="date" name="date" value="${esc(d.date)}" max="${today()}" required></label>
        <label class="field"><span class="lbl">Peso <em>kg</em></span><input name="weight_kg" inputmode="decimal" autocomplete="off" value="${esc(d.weight_kg ?? '')}" placeholder="0,0" required></label>
        <label class="field"><span class="lbl">Notas <em>opcional</em></span><input name="notes" value="${esc(d.notes ?? '')}"></label>
        <div class="btn-row">
          <button class="btn primary" type="submit">${d.id ? 'Guardar cambios' : 'Añadir registro'}</button>
          ${d.id ? `<button class="btn ghost danger-txt" type="button" data-del-weight="${d.id}">${icon('trash')} Borrar</button>` : ''}
        </div>
      </form>
      ${list.length ? `<section class="block">
        <h3>Evolución</h3>
        ${lineChart(list.map(w => ({ label: `${dayNum(w.date)}/${monShort(w.date)}`, value: w.weight_kg })), { fmt: v => fmtNum(v, 1) + ' kg' })}
        <div class="list">${rows.map(w => {
          const i = list.findIndex(x => x.id === w.id);
          const prev = i > 0 ? list[i - 1] : null;
          const delta = prev ? w.weight_kg - prev.weight_kg : null;
          return `<button type="button" class="act-card t-weight" data-edit-weight="${w.id}">
            <span class="act-ic">${icon('scale')}</span>
            <span class="act-body"><b>${fmtNum(w.weight_kg, 1)} kg</b><small>${fmtDate(w.date)}${w.notes ? ' · ' + esc(w.notes) : ''}</small></span>
            <span class="act-meta">${delta != null ? `<b class="wdelta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}">${delta > 0 ? '+' : ''}${fmtNum(delta, 1)} kg</b>` : ''}</span>
          </button>`;
        }).join('')}</div>
      </section>` : empty('Aún no has registrado tu peso. Añade el primero arriba, por ejemplo cada viernes.')}`;

    sheet.el.querySelector('.weight-form').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      const date = f.date.value, weight_kg = num(f.weight_kg.value);
      if (!date || !weight_kg) return;
      const id = f.id.value || undefined;
      // Un registro por fecha: si ya existe otro con esa fecha, lo sobrescribimos.
      const dup = db.allWeights().find(w => w.date === date && w.id !== id);
      const wasNew = !id;
      await db.saveWeight({ id: id || dup?.id, date, weight_kg, notes: f.notes.value.trim() || null });
      toast(wasNew ? 'Peso registrado' : 'Peso actualizado');
      draw();
    });
    sheet.el.querySelectorAll('[data-edit-weight]').forEach(b => b.addEventListener('click', () => {
      const w = db.getWeight(b.dataset.editWeight); if (w) draw(w);
    }));
    const delBtn = sheet.el.querySelector('[data-del-weight]');
    if (delBtn) delBtn.addEventListener('click', async () => {
      if (await ask('¿Borrar este registro de peso?', { ok: 'Borrar', danger: true })) {
        await db.removeWeight(delBtn.dataset.delWeight); toast('Registro borrado'); draw();
      }
    });
  };
  draw();
}

// ── Pantalla de acceso ──────────────────────────────────────
function showAuth() {
  app.innerHTML = `
    <section class="auth">
      <div class="auth-hero">
        <div class="auth-icons">${['gym', 'running', 'cycling', 'walking'].map(t => `<span class="t-${t}">${icon(t)}</span>`).join('')}</div>
        <h1>FIT<b>TRACK</b></h1>
        <p>Registra, planifica y analiza tu actividad física.</p>
      </div>
      <form class="auth-form">
        <label class="field"><span class="lbl">Email</span><input type="email" name="email" autocomplete="email" required></label>
        <label class="field"><span class="lbl">Contraseña</span><input type="password" name="password" autocomplete="current-password" minlength="6" required></label>
        <p class="form-error" hidden></p>
        <button class="btn primary" name="mode" value="in">Entrar</button>
        <button class="btn ghost" name="mode" value="up">Crear cuenta</button>
        <button type="button" class="link center" data-skip>Usar sin cuenta (sólo en este móvil)</button>
      </form>
    </section>`;
  const form = app.querySelector('form');
  const err = form.querySelector('.form-error');
  let mode = 'in';
  form.querySelectorAll('[name=mode]').forEach(b => b.addEventListener('click', () => mode = b.value));
  form.addEventListener('submit', async e => {
    e.preventDefault(); err.hidden = true;
    const email = form.email.value.trim(), pw = form.password.value;
    form.classList.add('busy');
    try {
      if (mode === 'up') {
        const r = await db.signUp(email, pw);
        if (!r.session) { err.textContent = 'Cuenta creada. Revisa tu email para confirmarla y después pulsa Entrar.'; err.hidden = false; err.classList.add('ok'); return; }
      } else await db.signIn(email, pw);
      start();
      const local = db.localItems(), localW = db.localWeights();
      if ((local.length || localW.length) && await ask(
        `Tienes ${local.length} actividades${localW.length ? ` y ${localW.length} registros de peso` : ''} guardados en modo local. ¿Subirlos a tu cuenta?`, { ok: 'Subir' })) {
        if (local.length) { await db.saveMany(local.map(x => ({ ...x, id: undefined }))); db.clearLocalItems(); }
        if (localW.length) { for (const w of localW) await db.saveWeight({ ...w, id: undefined }); db.clearLocalWeights(); }
        toast('Datos subidos');
      }
    } catch (ex) {
      err.textContent = /Invalid login/i.test(ex.message) ? 'Email o contraseña incorrectos.' : ex.message; err.hidden = false; err.classList.remove('ok');
    } finally { form.classList.remove('busy'); }
  });
  form.querySelector('[data-skip]').addEventListener('click', () => { db.prefs.set('skipAuth', true); start(); });
}

// ── Eventos globales ────────────────────────────────────────
app.addEventListener('click', async e => {
  const el = e.target.closest('[data-nav],[data-action],[data-open],[data-complete],[data-week],[data-add-day],[data-copy],[data-clear-week],[data-htype],[data-period]');
  if (!el) return;
  const ds = el.dataset;
  // ✓ dentro de una tarjeta: completar
  const comp = e.target.closest('[data-complete]');
  if (comp) {
    e.stopPropagation();
    comp.classList.add('pop'); setTimeout(() => comp.classList.remove('pop'), 500);
    const a = db.get(comp.dataset.complete); if (a) editActivity(a, { status: 'done' }); return;
  }
  if (ds.nav) { state.view = ds.nav; db.prefs.set('view', ds.nav); render(); window.scrollTo(0, 0); }
  else if (ds.action === 'add') newActivity({ date: state.view === 'plan' && state.planWeek > today() ? state.planWeek : today() });
  else if (ds.action === 'quickplan') newActivity({ date: today(), status: 'planned', type: ds.qpType, data: ds.qpMuscle ? { muscles: [ds.qpMuscle] } : {} });
  else if (ds.action === 'planweek') {
    let plan = [];
    try { plan = JSON.parse(ds.plan || '[]'); } catch {}
    if (plan.length) {
      await db.saveMany(plan.map(w => ({
        type: w.type, status: 'planned', date: w.date, duration_min: null,
        data: w.muscle ? { muscles: [w.muscle] } : {}, notes: '',
      })));
      toast(`Semana planificada: ${plan.length} actividades añadidas`);
      render();
    }
  }
  else if (ds.action === 'settings') openSettings();
  else if (ds.action === 'weight') openWeightLog(ds.weightDate || undefined);
  else if (ds.action === 'sync') { await db.sync(); toast(db.pendingCount() ? 'Sin conexión: se sincronizará más tarde' : 'Sincronizado', db.pendingCount() ? 'info' : 'ok'); }
  else if (ds.open) { const a = db.get(ds.open); if (a) editActivity(a); }
  else if (ds.week) { state.planWeek = ds.week === '0' ? weekStart(today()) : addDays(state.planWeek, 7 * Number(ds.week)); render(); }
  else if (ds.addDay) newActivity({ date: ds.addDay });
  else if (ds.copy) copyWeek(Number(ds.copy));
  else if ('clearWeek' in ds) {
    const ws = state.planWeek, we = addDays(ws, 6);
    const pl = db.all().filter(a => a.status === 'planned' && a.date >= ws && a.date <= we);
    if (await ask(`¿Borrar ${pl.length} actividades planificadas de esta semana?`, { ok: 'Borrar', danger: true })) {
      for (const a of pl) await db.remove(a.id);
      toast('Plan de la semana borrado');
    }
  }
  else if (ds.htype) { state.histType = ds.htype; render(); }
  else if (ds.period) { state.period = ds.period; render(); }
});
app.addEventListener('change', e => {
  if (e.target.matches('[data-hall]')) { state.histAll = e.target.checked; render(); }
  if (e.target.name === 'histgroup') { state.histGroup = e.target.value; render(); }
});

// Instalación PWA
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
window.addEventListener('online', render);
window.addEventListener('offline', render);

// ── Arranque ────────────────────────────────────────────────
let started = false;
function start() {
  if (!started) {
    db.onChange(() => { if (!document.querySelector('.auth')) render(); });
    db.onWeightChange(() => { if (!document.querySelector('.auth')) render(); });
    started = true;
  }
  render();
  if (new URLSearchParams(location.search).has('add')) { history.replaceState(null, '', './'); newActivity(); }
}
async function boot() {
  app.innerHTML = `<div class="splash">${icon('bolt', 'xl')}</div>`;
  await db.init();
  if (db.hasSupabase() && !db.currentUser() && !db.prefs.get('skipAuth', false)) showAuth();
  else start();
}
boot();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
