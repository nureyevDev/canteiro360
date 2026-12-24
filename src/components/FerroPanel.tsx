'use client';

import { useState } from 'react';
import { TABELA_FERRO_NBR7480, converterFerro, type UnidadeFerro } from '@/lib/ferro';
import { registrarMovimentacao } from '@/lib/obraService';
import { formatNumero, parseNumero } from '@/lib/utils';
import type { Material, TipoMovimentacao } from '@/types/obra';

interface Props {
  obraId: string;
  userId: string;
  ferros: Material[];
  canEdit: boolean;
}

export function FerroPanel({ obraId, userId, ferros, canEdit }: Props) {
  const [selectedId, setSelectedId] = useState(ferros[0]?.id ?? '');
  const [valor, setValor] = useState('1');
  const [unidade, setUnidade] = useState<UnidadeFerro>('barras');
  const [tipo, setTipo] = useState<TipoMovimentacao>('entrada');
  const [obs, setObs] = useState('');
  const [salvando, setSalvando] = useState(false);

  const ordenados = [...ferros].sort(
    (a, b) => Number(a.bitola_mm ?? 0) - Number(b.bitola_mm ?? 0)
  );
  const ferroAtual = ordenados.find((f) => f.id === selectedId) ?? ordenados[0];
  const comp = Number(ferroAtual?.comprimento_barra_m ?? 12);
  const kgM = Number(ferroAtual?.kg_por_metro ?? 0.245);
  const valorNum = parseNumero(valor);
  const conv = converterFerro(Number.isFinite(valorNum) ? valorNum : 0, unidade, kgM, comp);
  const totalKg = ordenados.reduce((acc, f) => acc + Number(f.estoque_atual), 0);

  async function handleSalvar() {
    if (!ferroAtual || !Number.isFinite(valorNum) || valorNum < 0) {
      alert('Informe um valor válido.');
      return;
    }

    setSalvando(true);
    try {
      await registrarMovimentacao({
        obraId,
        materialId: ferroAtual.id,
        materialNome: ferroAtual.nome,
        tipo,
        quantidade: Number(conv.kg.toFixed(3)),
        observacao:
          obs.trim() ||
          `${formatNumero(valorNum, 2)} ${unidade} (${formatNumero(conv.barras, 2)} barras / ${formatNumero(conv.metros, 2)} m)`,
        userId,
        estoqueAtualCache: Number(ferroAtual.estoque_atual),
      });
      setObs('');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao atualizar ferro.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-slate-950 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">
            Aço total em estoque
          </p>
          <p className="text-3xl font-extrabold tabular-nums mt-1">
            {formatNumero(totalKg, 2)} <span className="text-base font-medium text-amber-400">kg</span>
          </p>
        </div>
        <p className="text-xs text-slate-300 max-w-xs">
          Base de conversão oficial brasileira <strong>ABNT NBR 7480</strong> (barras padrão de 12 metros).
        </p>
      </div>

      {/* Cards de bitolas */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ordenados.map((f) => {
          const info = converterFerro(
            Number(f.estoque_atual),
            'kg',
            Number(f.kg_por_metro ?? 0.245),
            Number(f.comprimento_barra_m ?? 12)
          );
          const baixo = Number(f.estoque_atual) <= Number(f.estoque_minimo);
          const ativo = ferroAtual?.id === f.id;

          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setSelectedId(f.id)}
              className={`text-left rounded-2xl border bg-white p-4 shadow-sm transition ${
                ativo
                  ? 'border-amber-500 ring-2 ring-amber-500/25'
                  : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex justify-between items-start gap-2">
                <h3 className="font-bold text-slate-900">{f.nome}</h3>
                {baixo && (
                  <span className="text-[11px] font-bold bg-rose-50 text-rose-700 ring-1 ring-rose-200 px-2 py-0.5 rounded-full">
                    Baixo
                  </span>
                )}
              </div>
              <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-2">
                {formatNumero(info.barras, 2)}{' '}
                <span className="text-xs font-medium text-slate-500">barras (12m)</span>
              </p>
              <p className="text-xs text-slate-600 tabular-nums mt-1">
                {formatNumero(info.kg, 2)} kg • {formatNumero(info.metros, 1)} m •{' '}
                {formatNumero(info.cm, 0)} cm
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Massa linear: {f.kg_por_metro} kg/m
              </p>
            </button>
          );
        })}
      </div>

      {/* Calculadora / movimentação */}
      {canEdit && ferroAtual && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
          <div>
            <h3 className="font-bold text-slate-900">
              Lançar / converter: {ferroAtual.nome}
            </h3>
            <p className="text-xs text-slate-500">
              Digite em qualquer unidade — o sistema converte automaticamente.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoMovimentacao)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            >
              <option value="entrada">Entrada (compra)</option>
              <option value="saida">Saída (consumo na obra)</option>
              <option value="ajuste_contagem">Contagem / Saldo real</option>
            </select>

            <input
              type="text"
              inputMode="decimal"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder="Quantidade"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            />

            <select
              value={unidade}
              onChange={(e) => setUnidade(e.target.value as UnidadeFerro)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            >
              <option value="barras">Barras (12m)</option>
              <option value="kg">Quilos (kg)</option>
              <option value="metros">Metros (m)</option>
              <option value="cm">Centímetros (cm)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: 'Quilos', value: `${formatNumero(conv.kg, 2)} kg` },
              { label: 'Barras (12m)', value: formatNumero(conv.barras, 2) },
              { label: 'Metros', value: `${formatNumero(conv.metros, 2)} m` },
              { label: 'Centímetros', value: `${formatNumero(conv.cm, 0)} cm` },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-amber-50 border border-amber-100 p-3">
                <p className="text-[11px] font-medium text-amber-800">{item.label}</p>
                <p className="text-base font-extrabold text-slate-900 tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              placeholder="Observação opcional (ex.: viga baldrame / NF)"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            />
            <button
              disabled={salvando}
              onClick={handleSalvar}
              className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-6 py-2.5 text-sm transition disabled:opacity-60"
            >
              {salvando ? 'Salvando...' : 'Atualizar Estoque'}
            </button>
          </div>
        </div>
      )}

      {/* Tabela de referência */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm overflow-x-auto">
        <h3 className="font-bold text-slate-900 text-sm mb-3">
          Referência rápida — ABNT NBR 7480
        </h3>
        <table className="w-full text-sm text-left min-w-[420px]">
          <thead>
            <tr className="text-xs text-slate-500 border-b border-slate-100">
              <th className="py-2 font-semibold">Bitola</th>
              <th className="py-2 font-semibold">Aço</th>
              <th className="py-2 font-semibold text-right">kg / metro</th>
              <th className="py-2 font-semibold text-right">Peso 1 barra (12m)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {TABELA_FERRO_NBR7480.map((b) => (
              <tr key={b.bitolaMm}>
                <td className="py-2 font-semibold">{b.bitolaMm.toFixed(1)} mm</td>
                <td className="py-2 text-slate-600">{b.aco}</td>
                <td className="py-2 text-right">{b.kgPorMetro.toFixed(3)} kg</td>
                <td className="py-2 text-right font-bold">{b.barra12mKg.toFixed(3)} kg</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}