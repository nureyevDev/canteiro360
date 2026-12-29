'use client';

import { useMemo, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Check, ChevronLeft, ChevronRight, Copy, Pencil, Trash2, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import {
  deslocarQuinzena,
  formatDataBR,
  formatMoeda,
  formatNumero,
  getQuinzenaInfo,
  hojeISO,
  parseNumero,
} from '@/lib/utils';
import type {
  Presenca,
  StatusPresenca,
  TipoChavePix,
  TipoTrabalhador,
  Trabalhador,
} from '@/types/obra';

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

const PIX_LABEL: Record<TipoChavePix, string> = {
  cpf: 'CPF',
  cnpj: 'CNPJ',
  celular: 'Celular',
  email: 'E-mail',
  aleatoria: 'Chave aleatória',
};

type ModoPeriodo = 'quinzena' | 'tudo' | 'personalizado';

export function EfetivoPanel({ obraId, trabalhadores, presencas, canEdit }: Props) {
  const [dataChamada, setDataChamada] = useState(hojeISO());
  const [modoPeriodo, setModoPeriodo] = useState<ModoPeriodo>('quinzena');
  const [refQuinzena, setRefQuinzena] = useState(hojeISO());
  const [inicioCustom, setInicioCustom] = useState('');
  const [fimCustom, setFimCustom] = useState('');

  // Cadastro
  const [nome, setNome] = useState('');
  const [funcao, setFuncao] = useState('');
  const [tipo, setTipo] = useState<TipoTrabalhador>('fixo');
  const [diaria, setDiaria] = useState('');
  const [pixTipo, setPixTipo] = useState<TipoChavePix>('cpf');
  const [pixChave, setPixChave] = useState('');

  // Edição de funcionário existente (inclui cadastrar/alterar Pix)
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editNome, setEditNome] = useState('');
  const [editFuncao, setEditFuncao] = useState('');
  const [editTipo, setEditTipo] = useState<TipoTrabalhador>('fixo');
  const [editDiaria, setEditDiaria] = useState('');
  const [editPixTipo, setEditPixTipo] = useState<TipoChavePix>('cpf');
  const [editPixChave, setEditPixChave] = useState('');
  const [salvandoEdit, setSalvandoEdit] = useState(false);

  // Feedback de cópia
  const [copiadoKey, setCopiadoKey] = useState<string | null>(null);

  const quinzenaAtiva = useMemo(() => getQuinzenaInfo(refQuinzena), [refQuinzena]);

  const intervalo = useMemo(() => {
    if (modoPeriodo === 'quinzena') {
      return {
        inicio: quinzenaAtiva.inicio,
        fim: quinzenaAtiva.fim,
        titulo: quinzenaAtiva.label,
        sub: `${formatDataBR(quinzenaAtiva.inicio)} a ${formatDataBR(quinzenaAtiva.fim)}`,
      };
    }
    if (modoPeriodo === 'personalizado') {
      return {
        inicio: inicioCustom,
        fim: fimCustom,
        titulo: 'Período personalizado',
        sub:
          inicioCustom || fimCustom
            ? `${inicioCustom ? formatDataBR(inicioCustom) : 'início'} até ${
                fimCustom ? formatDataBR(fimCustom) : 'hoje'
              }`
            : 'Sem datas definidas (mostrando tudo)',
      };
    }
    return {
      inicio: '',
      fim: '',
      titulo: 'Todo o período',
      sub: 'Somatório geral de todas as chamadas',
    };
  }, [modoPeriodo, quinzenaAtiva, inicioCustom, fimCustom]);

  const presencasPeriodo = useMemo(
    () =>
      presencas.filter((p) => {
        if (intervalo.inicio && p.data < intervalo.inicio) return false;
        if (intervalo.fim && p.data > intervalo.fim) return false;
        return true;
      }),
    [presencas, intervalo.inicio, intervalo.fim]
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

  async function copiarTexto(texto: string, chaveFeedback: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoKey(chaveFeedback);
      setTimeout(() => {
        setCopiadoKey((curr) => (curr === chaveFeedback ? null : curr));
      }, 2000);
    } catch {
      alert('Não foi possível copiar automaticamente. Selecione e copie manualmente: ' + texto);
    }
  }

  async function cadastrarPessoa(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    const valorDiaria = parseNumero(diaria);
    const chaveLimpa = pixChave.trim();
    try {
      await addDoc(collection(db, 'trabalhadores'), {
        obra_id: obraId,
        nome: nome.trim(),
        funcao: funcao.trim() || 'Geral',
        tipo,
        valor_diaria: Number.isFinite(valorDiaria) && valorDiaria >= 0 ? valorDiaria : 0,
        pix_tipo: chaveLimpa ? pixTipo : null,
        pix_chave: chaveLimpa || '',
        ativo: true,
        created_at: serverTimestamp(),
      });
      setNome('');
      setFuncao('');
      setDiaria('');
      setPixChave('');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao cadastrar trabalhador.');
    }
  }

  function abrirEdicao(t: Trabalhador) {
    setEditandoId(t.id);
    setEditNome(t.nome);
    setEditFuncao(t.funcao);
    setEditTipo(t.tipo);
    setEditDiaria(String(t.valor_diaria ?? 0));
    setEditPixTipo(t.pix_tipo ?? 'cpf');
    setEditPixChave(t.pix_chave ?? '');
  }

  async function salvarEdicao(t: Trabalhador) {
    if (!editNome.trim()) return;
    const valorDiaria = parseNumero(editDiaria);
    const chaveLimpa = editPixChave.trim();
    setSalvandoEdit(true);
    try {
      await updateDoc(doc(db, 'trabalhadores', t.id), {
        nome: editNome.trim(),
        funcao: editFuncao.trim() || 'Geral',
        tipo: editTipo,
        valor_diaria: Number.isFinite(valorDiaria) && valorDiaria >= 0 ? valorDiaria : 0,
        pix_tipo: chaveLimpa ? editPixTipo : null,
        pix_chave: chaveLimpa || '',
        updated_at: serverTimestamp(),
      });
      setEditandoId(null);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao salvar alterações.');
    } finally {
      setSalvandoEdit(false);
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

  function copiarResumoPagamento() {
    const linhas = resumoEquipe
      .filter((t) => t.pagar > 0)
      .map((t) => {
        const pixTxt = t.pix_chave
          ? `Pix (${PIX_LABEL[t.pix_tipo ?? 'cpf']}): ${t.pix_chave}`
          : 'Pix: não cadastrado';
        return `• ${t.nome} (${formatNumero(t.dias, 1)} dia(s)) — ${formatMoeda(t.pagar)} | ${pixTxt}`;
      });

    if (linhas.length === 0) {
      alert('Nenhum valor a pagar neste período.');
      return;
    }

    const texto = [
      `Fechamento — ${intervalo.titulo} (${intervalo.sub})`,
      ...linhas,
      `TOTAL: ${formatMoeda(folhaTotal)}`,
    ].join('\n');

    copiarTexto(texto, 'resumo');
  }

  const labelValorCard = modoPeriodo === 'quinzena' ? 'Total na quinzena' : 'Total no período';

  return (
    <div className="space-y-4">
      {/* Resumo e controle da quinzena */}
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

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Fechamento</p>
            <div className="flex gap-1">
              {(
                [
                  { id: 'quinzena', label: 'Quinzena' },
                  { id: 'personalizado', label: 'Datas' },
                  { id: 'tudo', label: 'Tudo' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModoPeriodo(m.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition ${
                    modoPeriodo === m.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {modoPeriodo === 'quinzena' && (
            <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5">
              <button
                type="button"
                onClick={() => setRefQuinzena(deslocarQuinzena(refQuinzena, -1))}
                className="p-1 rounded-lg hover:bg-slate-200 text-slate-700"
                aria-label="Quinzena anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="text-center min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{quinzenaAtiva.label}</p>
                <p className="text-[11px] text-slate-500">{intervalo.sub}</p>
              </div>
              <button
                type="button"
                onClick={() => setRefQuinzena(deslocarQuinzena(refQuinzena, 1))}
                className="p-1 rounded-lg hover:bg-slate-200 text-slate-700"
                aria-label="Próxima quinzena"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {modoPeriodo === 'personalizado' && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={inicioCustom}
                onChange={(e) => setInicioCustom(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
              />
              <input
                type="date"
                value={fimCustom}
                onChange={(e) => setFimCustom(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
              />
            </div>
          )}

          {modoPeriodo === 'tudo' && (
            <p className="text-xs text-slate-500 pt-1">{intervalo.sub}</p>
          )}
        </div>

        <div className="bg-emerald-600 text-white rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2">
          <div>
            <p className="text-xs text-emerald-100 font-medium">{labelValorCard}</p>
            <p className="text-3xl font-extrabold tabular-nums mt-0.5">
              {formatMoeda(folhaTotal)}
            </p>
            <p className="text-[11px] text-emerald-100 mt-0.5">{intervalo.sub}</p>
          </div>
          <button
            type="button"
            onClick={copiarResumoPagamento}
            className="self-start inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[11px] font-semibold transition"
          >
            {copiadoKey === 'resumo' ? (
              <>
                <Check className="w-3.5 h-3.5" /> Resumo copiado!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" /> Copiar resumo p/ pagamento
              </>
            )}
          </button>
        </div>
      </div>

      {/* Cadastro com Pix */}
      {canEdit && (
        <form
          onSubmit={cadastrarPessoa}
          className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-2.5"
        >
          <p className="text-xs font-bold text-slate-700">Cadastrar trabalhador</p>
          <div className="grid gap-2.5 sm:grid-cols-4">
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
              placeholder="Função (ex: Pedreiro)"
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
          </div>

          <div className="grid gap-2.5 sm:grid-cols-4">
            <select
              value={pixTipo}
              onChange={(e) => setPixTipo(e.target.value as TipoChavePix)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            >
              {Object.entries(PIX_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  Pix: {v}
                </option>
              ))}
            </select>
            <input
              value={pixChave}
              onChange={(e) => setPixChave(e.target.value)}
              placeholder="Chave Pix (opcional)"
              className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm py-2.5"
            >
              + Adicionar
            </button>
          </div>
        </form>
      )}

      {/* Lista de trabalhadores */}
      <div className="space-y-2.5">
        {resumoEquipe.map((t) => {
          const statusDia = presencas.find(
            (p) => p.trabalhador_id === t.id && p.data === dataChamada
          )?.status;
          const emEdicao = editandoId === t.id;

          return (
            <div
              key={t.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-slate-900">{t.nome}</p>
                    <span className="text-[11px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                      {TIPO_LABEL[t.tipo]}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 tabular-nums">
                    {t.funcao} • Diária: {formatMoeda(t.valor_diaria)}
                  </p>

                  {/* Valor da quinzena / período destacado por funcionário */}
                  <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-emerald-50 border border-emerald-100 px-2.5 py-1 text-xs tabular-nums">
                    <span className="text-emerald-800 font-medium">{labelValorCard}:</span>
                    <strong className="text-emerald-700 text-sm">
                      {formatMoeda(t.pagar)}
                    </strong>
                    <span className="text-emerald-700/80">
                      ({formatNumero(t.dias, 1)} dia(s))
                    </span>
                  </div>

                  {/* Chave Pix */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {t.pix_chave ? (
                      <>
                        <span className="text-xs text-slate-600 break-all">
                          <strong>Pix ({PIX_LABEL[t.pix_tipo ?? 'cpf']}):</strong>{' '}
                          {t.pix_chave}
                        </span>
                        <button
                          type="button"
                          onClick={() => copiarTexto(t.pix_chave!, t.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 transition"
                        >
                          {copiadoKey === t.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" /> Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copiar Pix
                            </>
                          )}
                        </button>
                      </>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        Pix não cadastrado
                      </span>
                    )}
                  </div>
                </div>

                {canEdit && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {(['presente', 'meia', 'falta'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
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
                      type="button"
                      onClick={() => (emEdicao ? setEditandoId(null) : abrirEdicao(t))}
                      className={`p-2 rounded-xl transition ${
                        emEdicao
                          ? 'bg-amber-100 text-amber-800'
                          : 'text-slate-400 hover:text-amber-700 hover:bg-amber-50'
                      }`}
                      aria-label="Editar funcionário e chave Pix"
                    >
                      {emEdicao ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => desativarPessoa(t)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      aria-label="Remover da lista ativa"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Painel inline de edição (dados + Pix) */}
              {canEdit && emEdicao && (
                <div className="pt-3 border-t border-slate-100 grid gap-2 sm:grid-cols-6">
                  <input
                    value={editNome}
                    onChange={(e) => setEditNome(e.target.value)}
                    placeholder="Nome"
                    className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  />
                  <input
                    value={editFuncao}
                    onChange={(e) => setEditFuncao(e.target.value)}
                    placeholder="Função"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  />
                  <select
                    value={editTipo}
                    onChange={(e) => setEditTipo(e.target.value as TipoTrabalhador)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <option value="fixo">Equipe fixa</option>
                    <option value="operador">Operador</option>
                    <option value="cacambeiro">Caçambeiro</option>
                    <option value="visitante">Visitante</option>
                  </select>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={editDiaria}
                    onChange={(e) => setEditDiaria(e.target.value)}
                    placeholder="Diária (R$)"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  />
                  <select
                    value={editPixTipo}
                    onChange={(e) => setEditPixTipo(e.target.value as TipoChavePix)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    {Object.entries(PIX_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>
                        Pix: {v}
                      </option>
                    ))}
                  </select>
                  <input
                    value={editPixChave}
                    onChange={(e) => setEditPixChave(e.target.value)}
                    placeholder="Chave Pix"
                    className="sm:col-span-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  />
                  <button
                    disabled={salvandoEdit}
                    type="button"
                    onClick={() => salvarEdicao(t)}
                    className="sm:col-span-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs py-2 disabled:opacity-60"
                  >
                    {salvandoEdit ? 'Salvando...' : 'Salvar alterações'}
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {resumoEquipe.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            Nenhum trabalhador cadastrado nesta obra ainda.
          </div>
        )}
      </div>
    </div>
  );
}