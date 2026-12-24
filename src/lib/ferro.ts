export interface BitolaInfo {
  bitolaMm: number;
  aco: 'CA-60' | 'CA-50';
  kgPorMetro: number;
  barra12mKg: number;
}

export const TABELA_FERRO_NBR7480: BitolaInfo[] = [
  { bitolaMm: 5.0, aco: 'CA-60', kgPorMetro: 0.154, barra12mKg: 1.848 },
  { bitolaMm: 6.3, aco: 'CA-50', kgPorMetro: 0.245, barra12mKg: 2.94 },
  { bitolaMm: 8.0, aco: 'CA-50', kgPorMetro: 0.395, barra12mKg: 4.74 },
  { bitolaMm: 10.0, aco: 'CA-50', kgPorMetro: 0.617, barra12mKg: 7.404 },
  { bitolaMm: 12.5, aco: 'CA-50', kgPorMetro: 0.963, barra12mKg: 11.556 },
  { bitolaMm: 16.0, aco: 'CA-50', kgPorMetro: 1.578, barra12mKg: 18.936 },
];

export type UnidadeFerro = 'barras' | 'kg' | 'metros' | 'cm';

export function converterFerro(
  valor: number,
  origem: UnidadeFerro,
  kgPorMetro: number,
  comprimentoBarraM = 12
) {
  if (!Number.isFinite(valor) || valor < 0 || kgPorMetro <= 0) {
    return { barras: 0, kg: 0, metros: 0, cm: 0 };
  }

  let metros = 0;
  if (origem === 'metros') metros = valor;
  else if (origem === 'cm') metros = valor / 100;
  else if (origem === 'barras') metros = valor * comprimentoBarraM;
  else if (origem === 'kg') metros = valor / kgPorMetro;

  return {
    barras: metros / comprimentoBarraM,
    kg: metros * kgPorMetro,
    metros,
    cm: metros * 100,
  };
}