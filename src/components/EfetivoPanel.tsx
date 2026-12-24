'use client';

import { useMemo, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Trash2 } from 'lucide-react';
import { db } from '@/lib/firebase';
import { formatMoeda, formatNumero, hojeISO, parseNumero } from '@/lib/utils';
import type { Presenca, StatusPresenca, TipoTrabalhador, Trabalhador } from '@/types/obra';

interface Props {
  obraId: string;
  trabalhadores: Trabalhador[];
  presencas: Presenca[];
  canEdit: boolean;
}

const TIPO_LABEL: Record<TipoTrabalhador, string> = {
  fixo: 'Equipe fixa',
  operador: 'Operador',
  cacambeiro: 'Caçambeiro',
  visitante: 'Visitante',
};

export function EfetivoPanel({ obraId, trabalhadores, presencas, canEdit }: Props) {
  const [dataChamada, setDataChamada] = useState(hojeISO());
  const [inicioPeriodo, setInicioPeriodo] = useState('');
  const [fimPeriodo, setFimPeriodo] = useState('');

  // Cadastro
  const [nome, setNome] = useState('');
  const [funcao, setFuncao] = useState('');
  const [tipo, setTipo] = useState<TipoTrabalhador>('fixo');
  const [diaria, setDiaria] = useState('');

  const presencasPeriodo = useMemo(
    () =>
      presencas.filter((p) => {
        if (inicioPeriodo && p.data < inicioPeriodo) return false;
        if (fimPeriodo && p.data > fimPeriodo) return false;
        return true;
      }),
    [presencas, inicioPeriodo, fimPeriodo]
  );

  const resumoEquipe = useMemo(
    () =>
      trabalhadores.map((t) => {
        const regs = presencasPeriodo.filter((p) => p.trabalhador_id === t.id);
        const dias = regs.reduce(
          (acc, p) => acc + (p.status === 'presente' ? 1 : p.status === 'meia' ? 0.5 : 0),
          0
        );
        const pagar = regs.reduce((acc, p) => {
          const v = Number(p.valor_diaria_registrado);
          return acc + (p.status === 'presente' ? v : p.status === 'meia' ? v / 2 : 0);
        }, 0);
        return { ...t, dias, pagar };
      }),
    [trabalhadores, presencasPeriodo]
  );

  const folhaTotal = resumoEquipe.reduce((acc, i) => acc + i.pagar, 0);
  const presentesHoje = presencas.filter(
    (p) => p.data === dataChamada && (p.status === 'presente' || p.status === 'meia')
  ).length;

  async function cadastrarPessoa(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    const valorDiaria = parseNumero(diaria);
    try {
      await addDoc(collection(db, 'trabalhadores'), {
        obra_id: obraId,
        nome: nome.trim(),
        funcao: funcao.trim() || 'Geral',
        tipo,
        valor_diaria: Number.isFinite(valorDiaria) && valorDiaria >= 0 ? valorDiaria : 0,
        ativo: true,
        created_at: serverTimestamp(),
      });
      setNome('');
      setFuncao('');
      setDiaria('');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao cadastrar trabalhador.');
    }
  }

  async function marcarPresenca(t: Trabalhador, status: StatusPresenca) {
    const id = `${obraId}_${t.id}_${dataChamada}`;
    try {
      await setDoc(
        doc(db, 'presencas', id),
        {
          obra_id: obraId,
          trabalhador_id: t.id,
          data: dataChamada,
          status,
          valor_diaria_registrado: Number(t.valor_diaria),
          updated_at: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao salvar presença.');
    }
  }

  async function desativarPessoa(t: Trabalhador) {
    if (!confirm(`Remover ${t.nome} da lista ativa? O histórico de diárias será preservado.`)) {
      return;
    }
    try {
      await updateDoc(doc(db, 'trabalhadores', t.id), { ativo: false });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao remover trabalhador.');
    }
  }

  return (
    <div className="space-y-4">
      {/* Resumo e filtros de fechamento */}
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Data da chamada</p>
          <input
            type="date"
            value={dataChamada}
            onChange={(e) => setDataChamada(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
          <p className="text-[11px] text-slate-500 mt-1.5">
            Presentes/meia no dia: <strong>{presentesHoje}</strong>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Fechamento por período (opcional)</p>
          <div className="grid grid-cols-2 gap-2 mt-1.5">
            <input
              type="date"
              value={inicioPeriodo}
              onChange={(e) => setInicioPeriodo(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
            />
            <input
              type="date"
              value={fimPeriodo}
              onChange={(e) => setFimPeriodo(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
            />
          </div>
          {(inicioPeriodo || fimPeriodo) && (
            <button
              onClick={() => {
                setInicioPeriodo('');
                setFimPeriodo('');
              }}
              className="text-[11px] font-semibold text-amber-600 mt-1.5"
            >
              Limpar filtro de datas
            </button>
          )}
        </div>

        <div className="bg-emerald-600 text-white rounded-2xl p-4 shadow-sm flex flex-col justify-center">
          <p className="text-xs text-emerald-100 font-medium">Total a pagar no período</p>
          <p className="text-3xl font-extrabold tabular-nums mt-1">{formatMoeda(folhaTotal)}</p>
        </div>
      </div>

      {/* Cadastro */}
      {canEdit && (
        <form
          onSubmit={cadastrarPessoa}
          className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm grid gap-2.5 sm:grid-cols-5"
        >
          <input
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          />
          <input
            value={funcao}
            onChange={(e) => setFuncao(e.target.value)}
            placeholder="Função (ex: Eletricista)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          />
          <select
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoTrabalhador)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          >
            <option value="fixo">Equipe fixa / diarista</option>
            <option value="operador">Operador (eventual)</option>
            <option value="cacambeiro">Caçambeiro (eventual)</option>
            <option value="visitante">Visitante / prestador</option>
          </select>
          <input
            type="text"
            inputMode="decimal"
            value={diaria}
            onChange={(e) => setDiaria(e.target.value)}
            placeholder="Diária (R$)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm py-2.5"
          >
            + Adicionar
          </button>
        </form>
      )}

      {/* Lista de trabalhadores */}
      <div className="space-y-2.5">
        {resumoEquipe.map((t) => {
          const statusDia = presencas.find(
            (p) => p.trabalhador_id === t.id && p.data === dataChamada
          )?.status;

          return (
            <div
              key={t.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-slate-900">{t.nome}</p>
                  <span className="text-[11px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                    {TIPO_LABEL[t.tipo]}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {t.funcao} • Diária: {formatMoeda(t.valor_diaria)} • Acumulado:{' '}
                  <strong className="text-slate-800">
                    {formatNumero(t.dias, 1)} dia(s) = {formatMoeda(t.pagar)}
                  </strong>
                </p>
              </div>

              {canEdit && (
                <div className="flex items-center gap-1.5">
                  {(['presente', 'meia', 'falta'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => marcarPresenca(t, st)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold capitalize border transition ${
                        statusDia === st
                          ? st === 'presente'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : st === 'meia'
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {st === 'meia' ? 'Meia' : st}
                    </button>
                  ))}
                  <button
                    onClick={() => desativarPessoa(t)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    aria-label="Remover da lista ativa"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {resumoEquipe.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            Nenhum trabalhador cadastrado ainda.
          </div>
        )}
      </div>
    </div>
  );
}