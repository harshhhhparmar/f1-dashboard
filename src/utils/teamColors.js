const TEAMS = {
  red_bull: { name: 'Red Bull Racing', color: '#3671C6' },
  ferrari: { name: 'Ferrari', color: '#E80020' },
  mercedes: { name: 'Mercedes', color: '#27F4D2' },
  mclaren: { name: 'McLaren', color: '#FF8000' },
  aston_martin: { name: 'Aston Martin', color: '#229971' },
  alpine: { name: 'Alpine', color: '#FF87BC' },
  williams: { name: 'Williams', color: '#64C4FF' },
  rb: { name: 'Racing Bulls', color: '#6692FF' },
  haas: { name: 'Haas', color: '#B6BABD' },
  audi: { name: 'Audi', color: '#BB0A30' },
  sauber: { name: 'Sauber', color: '#52E252' },
  cadillac: { name: 'Cadillac', color: '#C6C9CE' },
};

const FALLBACK = '#8A94A3';

export function teamColor(constructorId) {
  return TEAMS[constructorId]?.color ?? FALLBACK;
}

export function teamName(constructorId, fallback = '') {
  return TEAMS[constructorId]?.name ?? fallback;
}

/** OpenF1 hands out bare hex codes ("F47600"); normalise them for CSS. */
export function normalizeHex(value) {
  if (!value || typeof value !== 'string') return FALLBACK;
  const hex = value.trim().replace(/^#/, '');
  return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex}` : FALLBACK;
}

export function withAlpha(hex, alpha) {
  const clean = normalizeHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
