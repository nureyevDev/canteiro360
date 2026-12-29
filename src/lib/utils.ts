export function parseNumero(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return NaN;
  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;
  return Number(normalized);
}

export function formatNumero(valor: number, casas = 2): string {
  return Number(valor || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: casas,
  });
}

export function formatMoeda(valor: number): string {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

// Data local do celular/PC (evita pular o dia após 21h no fuso de Brasília)
export function hojeISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDataBR(dataISO: string): string {
  if (!dataISO) return '';
  const [y, m, d] = dataISO.split('-');
  if (!y || !m || !d) return dataISO;
  return `${d}/${m}/${y}`;
}

export function timestampToMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'object' && value !== null && 'toMillis' in value) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string' || typeof value === 'number') {
    const ms = new Date(value).getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  return 0;
}

export function formatTimestampBR(value: unknown): string {
  const ms = timestampToMillis(value);
  if (!ms) return 'Sincronizando...';
  return new Date(ms).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface QuinzenaInfo {
  numero: 1 | 2;
  inicio: string; // YYYY-MM-DD
  fim: string;    // YYYY-MM-DD
  label: string;  // ex.: 2ª quinzena de Dez/2026
}

const MESES_CURTOS = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

export function getQuinzenaInfo(dataISO: string): QuinzenaInfo {
  const base = dataISO || hojeISO();
  const [yStr, mStr, dStr] = base.split('-');
  const y = Number(yStr);
  const m = Number(mStr); // 1..12
  const d = Number(dStr);
  const mm = String(m).padStart(2, '0');
  const mesLabel = MESES_CURTOS[m - 1] ?? mm;

  if (d <= 15) {
    return {
      numero: 1,
      inicio: `${y}-${mm}-01`,
      fim: `${y}-${mm}-15`,
      label: `1ª quinzena de ${mesLabel}/${y}`,
    };
  }

  // Day 0 do mês seguinte (índice 0-based == m) retorna o último dia do mês atual
  const ultimoDia = new Date(y, m, 0).getDate();
  return {
    numero: 2,
    inicio: `${y}-${mm}-16`,
    fim: `${y}-${mm}-${String(ultimoDia).padStart(2, '0')}`,
    label: `2ª quinzena de ${mesLabel}/${y}`,
  };
}

export function deslocarQuinzena(dataISO: string, delta: -1 | 1): string {
  const [yStr, mStr, dStr] = (dataISO || hojeISO()).split('-');
  let y = Number(yStr);
  let m = Number(mStr);
  const d = Number(dStr);

  if (delta === -1) {
    if (d > 15) return `${y}-${String(m).padStart(2, '0')}-01`;
    m -= 1;
    if (m < 1) {
      m = 12;
      y -= 1;
    }
    return `${y}-${String(m).padStart(2, '0')}-16`;
  }

  if (d <= 15) return `${y}-${String(m).padStart(2, '0')}-16`;
  m += 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return `${y}-${String(m).padStart(2, '0')}-01`;
}