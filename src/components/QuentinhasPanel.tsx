'use client';

import { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { Trash2 } from 'lucide-react';
import { db } from '@/lib/firebase';
import { formatDataBR, formatMoeda, hojeISO, parseNumero } from '@/lib/utils';
import type { QuentinhasRegistro } from '@/types/obra';

interface Props {
  obraId: string;
  userId: string;
  registros: QuentinhasRegistro[];
  canEdit: boolean;
}

export function QuentinhasPanel({ obraId, userId, registros, canEdit }: Props) {
  const [data, setData] = useState(hojeISO());
  const [qtd, setQtd] = useState('');
  const [valor, setValor] = useState('');
  const [fornecedor, setFornecedor] = useState('');
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');

  const filtrados = useMemo(
    () =>
      registros.filter((r) => {
        if (inicio && r.data < inicio) return false;
        if (fim && r.data > fim) return false;
        return true;
      }),
    [registros, inicio, fim]
  );

  const totalQtd = filtrados.reduce((acc, r) => acc + Number(r.quantidade), 0);
  const totalValor = filtrados.reduce(
    (acc, r) => acc + Number(r.quantidade) * Number(r.valor_unitario),
    0
  );
  const mediaDia = filtrados.length ? totalQtd / filtrados.length : 0;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const q = Math.round(parseNumero(qtd));
    const v = parseNumero(valor);
    if (!Number.isFinite(q) || q <= 0) {
      alert('Informe uma quantidade válida de quentinhas.');
      return;
    }

    try {
      await addDoc(collection(db, 'quentinhas'), {
        obra_id: obraId,
        data,
        quantidade: q,
        valor_unitario: Number.isFinite(v) && v >= 0 ? v : 0,
        fornecedor: fornecedor.trim(),
        created_by: userId,
        created_at: serverTimestamp(),
      });
      setQtd('');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao registrar alimentação.');
    }
  }

  async function excluir(id: string) {
    if (!confirm('Excluir este lançamento de quentinhas?')) return;
    try {
      await deleteDoc(doc(db, 'quentinhas', id));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao excluir.');
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Total de quentinhas</p>
          <p className="text-3xl font-extrabold text-slate-900 tabular-nums mt-1">{totalQtd}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Custo acumulado</p>
          <p className="text-3xl font-extrabold text-blue-700 tabular-nums mt-1">
            {formatMoeda(totalValor)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Média por lançamento</p>
          <p className="text-3xl font-extrabold text-slate-900 tabular-nums mt-1">
            {mediaDia.toFixed(1)}
          </p>
        </div>
      </div>

      {canEdit && (
        <form
          onSubmit={salvar}
          className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm grid gap-2.5 sm:grid-cols-5"
        >
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          />
          <input
            required
            type="number"
            min="1"
            value={qtd}
            onChange={(e) => setQtd(e.target.value)}
            placeholder="Qtd."
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          />
          <input
            type="text"
            inputMode="decimal"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="Valor unit. (R$)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          />
          <input
            value={fornecedor}
            onChange={(e) => setFornecedor(e.target.value)}
            placeholder="Restaurante / fornecedor"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm py-2.5"
          >
            Registrar
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="date"
          value={inicio}
          onChange={(e) => setInicio(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
        />
        <span className="text-xs text-slate-400">até</span>
        <input
          type="date"
          value={fim}
          onChange={(e) => setFim(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
        />
        {(inicio || fim) && (
          <button
            onClick={() => {
              setInicio('');
              setFim('');
            }}
            className="text-xs font-semibold text-amber-600"
          >
            Limpar
          </button>
        )}
      </div>

      <div className="space-y-2">
        {filtrados.map((r) => (
          <div
            key={r.id}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex items-center justify-between gap-3 text-sm"
          >
            <div>
              <p className="font-bold text-slate-900">
                {formatDataBR(r.data)} — {r.quantidade} quentinha(s)
              </p>
              <p className="text-xs text-slate-500">
                {formatMoeda(r.valor_unitario)}/un.
                {r.fornecedor ? ` • ${r.fornecedor}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-extrabold text-slate-900 tabular-nums">
                {formatMoeda(Number(r.quantidade) * Number(r.valor_unitario))}
              </span>
              {canEdit && (
                <button
                  onClick={() => excluir(r.id)}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  aria-label="Excluir registro"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}

        {filtrados.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            Nenhum lançamento de quentinhas ainda.
          </div>
        )}
      </div>
    </div>
  );
}