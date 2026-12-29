'use client';

import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowRight,
  ArrowUpCircle,
  ClipboardCheck,
  ShoppingCart,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import type {
  Material,
  Movimentacao,
  PedidoCompra,
  Presenca,
  QuentinhasRegistro,
} from '@/types/obra';
import {
  formatDataBR,
  formatMoeda,
  formatNumero,
  formatTimestampBR,
  getQuinzenaInfo,
  hojeISO,
} from '@/lib/utils';
import type { Aba } from './AppShell';

interface Props {
  materiais: Material[];
  movimentacoes: Movimentacao[];
  pedidos: PedidoCompra[];
  presencas: Presenca[];
  quentinhas: QuentinhasRegistro[];
  onNavigate: (aba: Aba) => void;
}

export function DashboardResumo({
  materiais,
  movimentacoes,
  pedidos,
  presencas,
  quentinhas,
  onNavigate,
}: Props) {
  const criticos = materiais.filter(
    (m) => Number(m.estoque_atual) <= Number(m.estoque_minimo)
  );
  const pedidosAbertos = pedidos.filter(
    (p) => p.status === 'pendente' || p.status === 'aprovado'
  );

  // Calcula apenas as presenças da quinzena atual (01–15 ou 16–fim do mês)
  const quinzena = getQuinzenaInfo(hojeISO());
  const folhaQuinzena = presencas
    .filter((p) => p.data >= quinzena.inicio && p.data <= quinzena.fim)
    .reduce((acc, p) => {
      const val = Number(p.valor_diaria_registrado);
      return acc + (p.status === 'presente' ? val : p.status === 'meia' ? val / 2 : 0);
    }, 0);

  const quentinhasQuinzena = quentinhas.filter(
    (q) => q.data >= quinzena.inicio && q.data <= quinzena.fim
  );
  const totalQtdComida = quentinhasQuinzena.reduce(
    (acc, q) => acc + Number(q.quantidade),
    0
  );
  const totalValorComida = quentinhasQuinzena.reduce(
    (acc, q) => acc + Number(q.quantidade) * Number(q.valor_unitario),
    0
  );

  const cards = [
    {
      label: 'Folha da quinzena',
      value: formatMoeda(folhaQuinzena),
      sub: `${formatDataBR(quinzena.inicio).slice(0, 5)} a ${formatDataBR(quinzena.fim).slice(0, 5)}`,
      icon: Wallet,
      color: 'bg-emerald-50 text-emerald-700',
      aba: 'efetivo' as Aba,
    },
    {
      label: 'Alimentação',
      value: `${totalQtdComida} un.`,
      sub: `${formatDataBR(quinzena.inicio).slice(0, 5)} a ${formatDataBR(quinzena.fim).slice(0, 5)} · ${formatMoeda(totalValorComida)}`,
      icon: UtensilsCrossed,
      color: 'bg-blue-50 text-blue-700',
      aba: 'quentinhas' as Aba,
    },
    {
      label: 'Pedidos abertos',
      value: String(pedidosAbertos.length),
      sub: 'Aguardando entrega',
      icon: ShoppingCart,
      color: 'bg-amber-50 text-amber-700',
      aba: 'pedidos' as Aba,
    },
    {
      label: 'Estoque baixo',
      value: String(criticos.length),
      sub: 'Itens no mínimo ou zerados',
      icon: AlertTriangle,
      color: criticos.length > 0 ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600',
      aba: 'materiais' as Aba,
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              onClick={() => onNavigate(c.aba)}
              className="group text-left bg-white rounded-2xl border border-slate-200/80 p-4 lg:p-5 shadow-sm hover:shadow-md hover:border-slate-300 transition"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={`p-2 rounded-xl ${c.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition" />
              </div>
              <p className="text-xs font-medium text-slate-500">{c.label}</p>
              <p className="text-xl lg:text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                {c.value}
              </p>
              <p className="text-[11px] text-slate-400 mt-1 truncate">{c.sub}</p>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Materiais críticos */}
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900">Atenção no estoque</h3>
              <p className="text-xs text-slate-500">Itens no limite ou zerados</p>
            </div>
            <button
              onClick={() => onNavigate('pedidos')}
              className="text-xs font-semibold text-amber-600 hover:text-amber-700"
            >
              Fazer pedido →
            </button>
          </div>

          {criticos.length === 0 ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4 text-sm text-emerald-800">
              Todos os materiais estão acima do nível mínimo.
            </div>
          ) : (
            <div className="space-y-3">
              {criticos.slice(0, 6).map((m) => {
                const atual = Number(m.estoque_atual);
                const min = Number(m.estoque_minimo);
                const pct =
                  min > 0 ? Math.min(100, Math.max(0, Math.round((atual / min) * 100))) : 0;
                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex justify-between items-center text-sm mb-2">
                      <span className="font-semibold text-slate-800">{m.nome}</span>
                      <span className="font-bold text-rose-600 tabular-nums">
                        {formatNumero(atual, 2)} {m.unidade}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      Mínimo recomendado: {formatNumero(min, 2)} {m.unidade}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Últimas movimentações */}
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="font-bold text-slate-900">Últimas movimentações</h3>
            <p className="text-xs text-slate-500">
              Entradas, saídas e diferenças calculadas nas contagens
            </p>
          </div>

          {movimentacoes.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-4 text-sm text-slate-500">
              Nenhuma movimentação registrada ainda.
            </div>
          ) : (
            <div className="space-y-2.5">
              {movimentacoes.slice(0, 8).map((mov) => {
                const matNome =
                  mov.material_nome ??
                  materiais.find((m) => m.id === mov.material_id)?.nome ??
                  'Material';
                const diff = mov.diferenca ?? 0;
                const Icon =
                  mov.tipo === 'entrada'
                    ? ArrowUpCircle
                    : mov.tipo === 'saida'
                    ? ArrowDownCircle
                    : ClipboardCheck;
                const color =
                  mov.tipo === 'entrada'
                    ? 'text-emerald-600 bg-emerald-50'
                    : mov.tipo === 'saida'
                    ? 'text-rose-600 bg-rose-50'
                    : 'text-slate-700 bg-slate-100';

                return (
                  <div
                    key={mov.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`p-2 rounded-xl shrink-0 ${color}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">
                          {matNome}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {mov.tipo === 'ajuste_contagem'
                            ? `Contagem → saldo ${formatNumero(mov.saldo_novo ?? mov.quantidade, 2)}`
                            : mov.tipo === 'entrada'
                            ? 'Entrada'
                            : 'Saída'}{' '}
                          • {formatTimestampBR(mov.created_at)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-sm font-bold tabular-nums shrink-0 ${
                        diff > 0
                          ? 'text-emerald-600'
                          : diff < 0
                          ? 'text-rose-600'
                          : 'text-slate-600'
                      }`}
                    >
                      {diff > 0 ? '+' : ''}
                      {formatNumero(diff, 2)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}