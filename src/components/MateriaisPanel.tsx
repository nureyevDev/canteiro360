'use client';

import { useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { cadastrarMaterial, registrarMovimentacao } from '@/lib/obraService';
import { formatNumero, parseNumero } from '@/lib/utils';
import type { CategoriaMaterial, Material, PedidoCompra, TipoMovimentacao } from '@/types/obra';

interface Props {
  obraId: string;
  userId: string;
  materiais: Material[];
  pedidos: PedidoCompra[];
  canEdit: boolean;
}

const CATEGORIAS_FILTRO: ('todos' | Exclude<CategoriaMaterial, 'ferro'>)[] = [
  'todos',
  'cimento',
  'areia',
  'pedra',
  'bloco',
  'tijolo',
  'ferramenta',
  'outros',
];

export function MateriaisPanel({ obraId, userId, materiais, pedidos, canEdit }: Props) {
  const [filtro, setFiltro] = useState('todos');
  const [busca, setBusca] = useState('');
  const [quantidades, setQuantidades] = useState<Record<string, string>>({});
  const [obsMap, setObsMap] = useState<Record<string, string>>({});
  const [salvandoId, setSalvandoId] = useState<string | null>(null);

  // Novo material
  const [showNovo, setShowNovo] = useState(false);
  const [novoNome, setNovoNome] = useState('');
  const [novoCat, setNovoCat] = useState<CategoriaMaterial>('outros');
  const [novoUnidade, setNovoUnidade] = useState('un');
  const [novoSaldo, setNovoSaldo] = useState('0');
  const [novoMin, setNovoMin] = useState('1');

  const filtrados = materiais.filter(
    (m) =>
      m.categoria !== 'ferro' &&
      (filtro === 'todos' || m.categoria === filtro) &&
      m.nome.toLowerCase().includes(busca.trim().toLowerCase())
  );

  function totalPedidoAberto(materialId: string) {
    return pedidos
      .filter(
        (p) =>
          p.material_id === materialId && (p.status === 'pendente' || p.status === 'aprovado')
      )
      .reduce((acc, p) => acc + Number(p.quantidade), 0);
  }

  async function movimentar(m: Material, tipo: TipoMovimentacao) {
    const qtd = parseNumero(quantidades[m.id] ?? '');
    if (!Number.isFinite(qtd) || qtd < 0) {
      alert('Informe uma quantidade válida.');
      return;
    }

    setSalvandoId(m.id);
    try {
      await registrarMovimentacao({
        obraId,
        materialId: m.id,
        materialNome: m.nome,
        tipo,
        quantidade: qtd,
        observacao:
          obsMap[m.id]?.trim() ||
          (tipo === 'ajuste_contagem'
            ? 'Conferência periódica de saldo'
            : tipo === 'entrada'
            ? 'Entrada manual'
            : 'Saída / uso na obra'),
        userId,
        estoqueAtualCache: Number(m.estoque_atual),
      });
      setQuantidades((prev) => ({ ...prev, [m.id]: '' }));
      setObsMap((prev) => ({ ...prev, [m.id]: '' }));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao movimentar material.');
    } finally {
      setSalvandoId(null);
    }
  }

  async function handleCriarMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!novoNome.trim()) return;
    const saldo = parseNumero(novoSaldo);
    const min = parseNumero(novoMin);
    try {
      await cadastrarMaterial({
        obraId,
        nome: novoNome,
        categoria: novoCat,
        unidade: novoUnidade,
        estoqueAtual: Number.isFinite(saldo) && saldo >= 0 ? saldo : 0,
        estoqueMinimo: Number.isFinite(min) && min >= 0 ? min : 0,
      });
      setNovoNome('');
      setNovoSaldo('0');
      setNovoMin('1');
      setShowNovo(false);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao cadastrar item.');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar material ou ferramenta..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
          />
        </div>
        {canEdit && (
          <button
            onClick={() => setShowNovo((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-white px-4 py-2 text-sm font-semibold hover:bg-slate-800 transition"
          >
            {showNovo ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showNovo ? 'Fechar' : 'Novo item'}
          </button>
        )}
      </div>

      {showNovo && canEdit && (
        <form
          onSubmit={handleCriarMaterial}
          className="bg-white rounded-2xl border border-amber-200 p-4 shadow-sm grid gap-3 sm:grid-cols-6"
        >
          <input
            required
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            placeholder="Nome (ex: Cal 20kg)"
            className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            value={novoCat}
            onChange={(e) => setNovoCat(e.target.value as CategoriaMaterial)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
          >
            <option value="cimento">Cimento</option>
            <option value="areia">Areia</option>
            <option value="pedra">Pedra</option>
            <option value="bloco">Bloco</option>
            <option value="tijolo">Tijolo</option>
            <option value="ferramenta">Ferramenta</option>
            <option value="outros">Outros</option>
          </select>
          <input
            required
            value={novoUnidade}
            onChange={(e) => setNovoUnidade(e.target.value)}
            placeholder="Unidade (saco, m³, un)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            inputMode="decimal"
            value={novoSaldo}
            onChange={(e) => setNovoSaldo(e.target.value)}
            placeholder="Saldo inicial"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            inputMode="decimal"
            value={novoMin}
            onChange={(e) => setNovoMin(e.target.value)}
            placeholder="Estoque mín."
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="sm:col-span-6 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm py-2.5 hover:bg-amber-400 transition"
          >
            Salvar material / ferramenta
          </button>
        </form>
      )}

      {/* Filtros por aba/categoria */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {CATEGORIAS_FILTRO.map((cat) => (
          <button
            key={cat}
            onClick={() => setFiltro(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap transition ${
              filtro === cat
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Cards de estoque */}
      <div className="grid gap-4 sm:grid-cols-2">
        {filtrados.map((m) => {
          const atual = Number(m.estoque_atual);
          const min = Number(m.estoque_minimo);
          const baixo = atual <= min;
          const emPedido = totalPedidoAberto(m.id);
          const busy = salvandoId === m.id;

          return (
            <div
              key={m.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4"
            >
              <div className="flex justify-between items-start gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {m.categoria}
                  </span>
                  <h3 className="text-base font-bold text-slate-900">{m.nome}</h3>
                </div>
                {baixo ? (
                  <span className="text-[11px] font-bold bg-rose-50 text-rose-700 ring-1 ring-rose-200 px-2.5 py-0.5 rounded-full">
                    Pedir mais
                  </span>
                ) : (
                  <span className="text-[11px] font-bold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 px-2.5 py-0.5 rounded-full">
                    OK
                  </span>
                )}
              </div>

              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-xs text-slate-500">Saldo atual</p>
                  <p className="text-3xl font-extrabold text-slate-900 tabular-nums">
                    {formatNumero(atual, 2)}{' '}
                    <span className="text-sm font-medium text-slate-500">{m.unidade}</span>
                  </p>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <p>Mínimo: {formatNumero(min, 2)}</p>
                  {emPedido > 0 && (
                    <p className="text-amber-600 font-semibold">
                      Pedido aberto: +{formatNumero(emPedido, 2)} {m.unidade}
                    </p>
                  )}
                </div>
              </div>

              {canEdit && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={quantidades[m.id] ?? ''}
                      onChange={(e) => setQuantidades((p) => ({ ...p, [m.id]: e.target.value }))}
                      placeholder={`Qtd. (${m.unidade})`}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white focus:border-amber-500"
                    />
                    <input
                      type="text"
                      value={obsMap[m.id] ?? ''}
                      onChange={(e) => setObsMap((p) => ({ ...p, [m.id]: e.target.value }))}
                      placeholder="Obs. (opcional)"
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white focus:border-amber-500"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      disabled={busy}
                      onClick={() => movimentar(m, 'entrada')}
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 transition disabled:opacity-60"
                    >
                      + Entrada
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => movimentar(m, 'saida')}
                      className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold py-2.5 transition disabled:opacity-60"
                    >
                      − Saída
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => movimentar(m, 'ajuste_contagem')}
                      className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-2.5 transition disabled:opacity-60"
                    >
                      Contar saldo
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filtrados.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
          Nenhum item encontrado com esse filtro.
        </div>
      )}
    </div>
  );
}