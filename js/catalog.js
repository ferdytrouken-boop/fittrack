// Catálogos: tipos de actividad, grupos musculares y ejercicios.

export const TYPES = {
  gym:        { label: 'Gimnasio',  short: 'Gym',      color: 'var(--c-gym)' },
  abs:        { label: 'Tabla de abdominales', short: 'Abdominales', color: 'var(--c-abs)' },
  running:    { label: 'Running',   short: 'Running',  color: 'var(--c-run)' },
  cycling:    { label: 'Bicicleta', short: 'Bici',     color: 'var(--c-bike)' },
  walking:    { label: 'Caminata',  short: 'Caminata', color: 'var(--c-walk)' },
  elliptical: { label: 'Elíptica',  short: 'Elíptica', color: 'var(--c-ellip)' },
  spinning:   { label: 'Spinning',  short: 'Spinning', color: 'var(--c-spin)' },
  football:   { label: 'Fútbol',    short: 'Fútbol',   color: 'var(--c-foot)' },
  other:      { label: 'Otra',      short: 'Otra',     color: 'var(--c-other)' },
};
export const TYPE_ORDER = ['gym', 'abs', 'running', 'cycling', 'walking', 'elliptical', 'spinning', 'football', 'other'];

export const REGIONS = [
  { id: 'upper', label: 'Tren superior' },
  { id: 'core',  label: 'Core' },
  { id: 'lower', label: 'Tren inferior' },
];

// `tip`: un ejercicio del grupo + un vídeo tutorial real de YouTube, para las
// sugerencias del mascota de Hoy. Son vídeos concretos elegidos a mano (no
// generados), así que si alguno se cae algún día, basta con cambiar la URL.
export const MUSCLES = [
  { id: 'pecho',     label: 'Pecho',          region: 'upper', exercises: ['Press banca', 'Press inclinado', 'Press con mancuernas', 'Aperturas', 'Cruce de poleas', 'Fondos', 'Flexiones'],
    tip: { exercise: 'Press banca', url: 'https://www.youtube.com/watch?v=KhQWlPv38Wg' } },
  { id: 'espalda',   label: 'Espalda',        region: 'upper', exercises: ['Dominadas', 'Jalón al pecho', 'Remo con barra', 'Remo con mancuerna', 'Remo en polea baja', 'Pullover'],
    tip: { exercise: 'Dominadas', url: 'https://www.youtube.com/watch?v=8mhDd9Ahl1M' } },
  { id: 'hombro',    label: 'Hombro',         region: 'upper', exercises: ['Press militar', 'Press Arnold', 'Elevaciones laterales', 'Elevaciones frontales', 'Pájaros', 'Face pull'],
    tip: { exercise: 'Press militar con barra', url: 'https://www.youtube.com/watch?v=OHxSwnkSxB8' } },
  { id: 'biceps',    label: 'Bíceps',         region: 'upper', exercises: ['Curl con barra', 'Curl con mancuernas', 'Curl martillo', 'Curl predicador', 'Curl en polea'],
    tip: { exercise: 'Curl con barra', url: 'https://www.youtube.com/watch?v=P6swDsMzqm0' } },
  { id: 'triceps',   label: 'Tríceps',        region: 'upper', exercises: ['Press francés', 'Extensión en polea', 'Fondos en banco', 'Patada de tríceps', 'Press cerrado'],
    tip: { exercise: 'Press francés', url: 'https://www.youtube.com/watch?v=8f3g6mSk9Nw' } },
  { id: 'antebrazo', label: 'Antebrazo',      region: 'upper', exercises: ['Curl de muñeca', 'Curl invertido', 'Paseo del granjero'],
    tip: { exercise: 'Curl de muñeca', url: 'https://www.youtube.com/watch?v=s5lhlt5FeP4' } },
  { id: 'trapecio',  label: 'Trapecio',       region: 'upper', exercises: ['Encogimientos', 'Remo al mentón'],
    tip: { exercise: 'Encogimientos', url: 'https://www.youtube.com/watch?v=lsWCVukYaPA' } },
  { id: 'core',      label: 'Abdomen',        region: 'core',  exercises: ['Plancha', 'Crunch', 'Elevación de piernas', 'Rueda abdominal', 'Russian twist', 'Pallof press'],
    tip: { exercise: 'Plancha', url: 'https://www.youtube.com/watch?v=Bsof_3XO2Tg' } },
  { id: 'lumbar',    label: 'Lumbar',         region: 'core',  exercises: ['Hiperextensiones', 'Superman', 'Buenos días'],
    tip: { exercise: 'Hiperextensiones', url: 'https://www.youtube.com/watch?v=6cQUixVsnwE' } },
  { id: 'cuadriceps',label: 'Cuádriceps',     region: 'lower', exercises: ['Sentadilla', 'Prensa', 'Extensión de cuádriceps', 'Zancadas', 'Sentadilla búlgara', 'Hack squat'],
    tip: { exercise: 'Sentadilla', url: 'https://www.youtube.com/watch?v=9D7zI27gFHM' } },
  { id: 'isquios',   label: 'Isquiotibiales', region: 'lower', exercises: ['Peso muerto rumano', 'Curl femoral tumbado', 'Curl femoral sentado', 'Nordic curl'],
    tip: { exercise: 'Peso muerto rumano', url: 'https://www.youtube.com/watch?v=rjvlSfZ-PQw' } },
  { id: 'gluteo',    label: 'Glúteo',         region: 'lower', exercises: ['Hip thrust', 'Puente de glúteo', 'Patada de glúteo', 'Abducción en máquina'],
    tip: { exercise: 'Hip thrust', url: 'https://www.youtube.com/watch?v=vOuz3pUWU0Y' } },
  { id: 'gemelo',    label: 'Gemelo',         region: 'lower', exercises: ['Elevación de talones de pie', 'Elevación de talones sentado'],
    tip: { exercise: 'Elevación de talones de pie', url: 'https://www.youtube.com/watch?v=S1oGhu9Dvzo' } },
  { id: 'aductor',   label: 'Aductores',      region: 'lower', exercises: ['Máquina de aductores', 'Sentadilla sumo', 'Plancha Copenhague'],
    tip: { exercise: 'Máquina de aductores', url: 'https://www.youtube.com/watch?v=gm8oEdCQg4o' } },
];
export const MUSCLE_BY_ID = Object.fromEntries(MUSCLES.map(m => [m.id, m]));

// Vídeo para la actividad independiente "Tabla de abdominales" (no es un grupo muscular de MUSCLES).
export const ABS_TIP = { exercise: 'Rutina de abdominales en casa', url: 'https://www.youtube.com/watch?v=wCm9Vcsys3E' };

// Un vídeo tutorial por cada deporte (aparte de Gimnasio, que usa el `tip` de MUSCLES,
// y Tabla de abdominales, que usa ABS_TIP). Mismo criterio: elegidos a mano, reales.
export const TYPE_TIPS = {
  running:    { exercise: 'Técnica de carrera', url: 'https://www.youtube.com/watch?v=Z8h6n8b6iXo' },
  cycling:    { exercise: 'Técnica de pedaleo', url: 'https://www.youtube.com/watch?v=dDh8VS6pfrU' },
  walking:    { exercise: 'Técnica para caminar rápido', url: 'https://www.youtube.com/watch?v=zzX2wSnp-aY' },
  elliptical: { exercise: 'Uso correcto de la elíptica', url: 'https://www.youtube.com/watch?v=KyhySTaOC8M' },
  spinning:   { exercise: 'Postura en spinning', url: 'https://www.youtube.com/watch?v=0XnozxOwtBs' },
  football:   { exercise: 'Calentamiento pre-partido', url: 'https://www.youtube.com/watch?v=X3jkoi6O6tY' },
  other:      { exercise: 'Calentamiento general', url: 'https://www.youtube.com/watch?v=mHP_rcA0xEc' },
};

export const RUN_KINDS = ['Rodaje', 'Series', 'Tirada larga', 'Fartlek', 'Tempo', 'Recuperación', 'Competición'];
export const CYCLE_KINDS = ['Carretera', 'Montaña (MTB)', 'Ciudad', 'Rodillo (indoor)', 'Gravel'];
export const WALK_KINDS = ['Paseo', 'Caminata rápida', 'Senderismo', 'Recuperación'];
export const FOOT_FORMATS = ['Fútbol 7', 'Fútbol 11', 'Fútbol sala', 'Fútbol 5'];
export const RESULTS = ['Victoria', 'Empate', 'Derrota'];
export const STATUS = {
  planned: 'Planificada',
  done: 'Realizada',
  skipped: 'No realizada',
};
