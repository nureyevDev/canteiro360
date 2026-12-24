'use client';

import { useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { marcarPedidoEntregue } from '@/lib/obraService';
import { formatNumero, formatTimestampBR, parseNumero } from '@/lib/utils';
import type { Material, PedidoCompra, StatusPedido } from '@/types/obra';

interface Props {
  obraId: string;
  userId: string;
  materiais: Material[];
  pedidos: PedidoCompra[];
  canEdit: boolean;
}

const STATUS_STYLE: Record<StatusPedido, string> = {
  pendente: 'bg-amber-50 text-amber-700 ring-amber-200',
  aprovado: 'bg-blue-50 text-blue-700 ring-blue-200',
  entregue: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  cancelado: 'bg-slate-100 text-slate-500 ring-slate-200',
};

export function PedidosPanel({ obraId, userId, materiais, pedidos, canEdit }: Props) {
  const [materialId, setMaterialId] = useState('');
  const [quantidade, setQuantidade] = useState('');
  const [obs, setObs] = useState('');
  const [filtro, setFiltro] = useState<'todos' | 'abertos' | 'entregues' | 'cancelados'>('todos');
  const [salvando, setSalvando] = useState(false);

  const activeMaterialId = materialId || materiais[0]?.id || '';
  const matSelecionado = materiais.find((m) => m.id === activeMaterialId);

  const pedidosFiltrados = pedidos.filter((p) => {
    if (filtro === 'abertos') return p.status === 'pendente' || p.status === 'aprovado';
    if (filtro === 'entregues') return p.status === 'entregue';
    if (filtro === 'cancelados') return p.status === 'cancelado';
    return true;
  });

  async function criarPedido(e: React.FormEvent) {
    e.preventDefault();
    const qtd = parseNumero(quantidade);
    if (!matSelecionado || !Number.isFinite(qtd) || qtd <= 0) {
      alert('Selecione o material e informe uma quantidade maior que zero.');
      return;
    }

    setSalvando(true);
    try {
      await addDoc(collection(db, 'pedidos'), {
        obra_id: obraId,
        material_id: matSelecionado.id,
        material_nome: matSelecionado.nome,
        material_unidade: matSelecionado.unidade,
        quantidade: Number(qtd.toFixed(3)),
        status: 'pendente',
        observacao: obs.trim(),
        created_by: userId,
        created_at: serverTimestamp(),
      });
      setQuantidade('');
      setObs('');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao registrar pedido.');
    } finally {
      setSalvando(false);
    }
  }

  async function alterarStatus(pedidoId: string, status: StatusPedido) {
    try {
      if (status === 'entregue') {
        await marcarPedidoEntregue({ pedidoId, userId });
      } else {
        await updateDoc(doc(db, 'pedidos', pedidoId), { status });
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao atualizar pedido.');
    }
  }

  return (
    <div className="space-y-4">
      {canEdit && (
        <form
          onSubmit={criarPedido}
          className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-3"
        >
          <h3 className="font-bold text-slate-900">Registrar novo pedido de compra</h3>
          <div className="grid gap-3 sm:grid-cols-4">
            <select
              value={activeMaterialId}
              onChange={(e) => setMaterialId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            >
              {materiais.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome} ({m.unidade})
                </option>
              ))}
            </select>
            <input
              type="text"
              inputMode="decimal"
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
              placeholder={`Qtd. (${matSelecionado?.unidade ?? 'un'})`}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            />
            <input
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              placeholder="Fornecedor / previsão"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            />
            <button
              disabled={salvando}
              type="submit"
              className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm py-2.5 transition disabled:opacity-60"
            >
              {salvando ? 'Salvando...' : 'Criar pedido'}
            </button>
          </div>
          {matSelecionado?.categoria === 'ferro' && (
            <p className="text-xs text-slate-500">
              Dica: aço é registrado em <strong>kg</strong>. 1 barra (12m) de{' '}
              {matSelecionado.nome} pesa{' '}
              <strong>
                {formatNumero(Number(matSelecionado.kg_por_metro ?? 0) * 12, 3)} kg
              </strong>
              .
            </p>
          )}
        </form>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'todos', label: 'Todos' },
            { id: 'abertos', label: 'Em aberto' },
            { id: 'entregues', label: 'Entregues' },
            { id: 'cancelados', label: 'Cancelados' },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
              filtro === f.id
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {pedidosFiltrados.map((p) => (
          <div
            key={p.id}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold text-slate-900">
                  {p.material_nome} — {formatNumero(p.quantidade, 2)} {p.material_unidade}
                </p>
                <span
                  className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ring-1 ${STATUS_STYLE[p.status]}`}
                >
                  {p.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {formatTimestampBR(p.created_at)}
                {p.observacao ? ` • ${p.observacao}` : ''}
              </p>
            </div>

            {canEdit && (p.status === 'pendente' || p.status === 'aprovado') && (
              <div className="flex flex-wrap gap-2">
                {p.status === 'pendente' && (
                  <button
                    onClick={() => alterarStatus(p.id, 'aprovado')}
                    className="rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold px-3 py-2"
                  >
                    Aprovar
                  </button>
                )}
                <button
                  onClick={() => alterarStatus(p.id, 'entregue')}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2"
                >
                  Entregue (+Estoque)
                </button>
                <button
                  onClick={() => alterarStatus(p.id, 'cancelado')}
                  className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-2"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        ))}
        {pedidosFiltrados.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            Nenhum pedido neste filtro.
          </div>
        )}
      </div>
    </div>
  );
}