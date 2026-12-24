import {
  addDoc,
  collection,
  doc,
  increment,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { TABELA_FERRO_NBR7480 } from './ferro';
import type { CategoriaMaterial, TipoMovimentacao } from '@/types/obra';

export async function criarObraInicial(nome: string, endereco: string) {
  const batch = writeBatch(db);
  const obraRef = doc(collection(db, 'obras'));

  batch.set(obraRef, {
    nome: nome.trim() || 'Obra Principal',
    endereco: endereco.trim() || 'Endereço não informado',
    ativa: true,
    created_at: serverTimestamp(),
  });

  const baseMateriais: {
    nome: string;
    categoria: CategoriaMaterial;
    unidade: string;
    estoque_minimo: number;
  }[] = [
    { nome: 'Cimento 50kg', categoria: 'cimento', unidade: 'saco', estoque_minimo: 50 },
    { nome: 'Areia', categoria: 'areia', unidade: 'm³', estoque_minimo: 5 },
    { nome: 'Pedra (Brita)', categoria: 'pedra', unidade: 'm³', estoque_minimo: 5 },
    { nome: 'Bloco', categoria: 'bloco', unidade: 'un', estoque_minimo: 300 },
    { nome: 'Tijolo', categoria: 'tijolo', unidade: 'un', estoque_minimo: 500 },
    { nome: 'Betoneira', categoria: 'ferramenta', unidade: 'un', estoque_minimo: 1 },
    { nome: 'Carrinho de mão', categoria: 'ferramenta', unidade: 'un', estoque_minimo: 2 },
  ];

  for (const item of baseMateriais) {
    const matRef = doc(collection(db, 'materiais'));
    batch.set(matRef, {
      obra_id: obraRef.id,
      nome: item.nome,
      categoria: item.categoria,
      unidade: item.unidade,
      estoque_atual: 0,
      estoque_minimo: item.estoque_minimo,
      bitola_mm: null,
      kg_por_metro: null,
      comprimento_barra_m: null,
      updated_at: serverTimestamp(),
    });
  }

  for (const bitola of TABELA_FERRO_NBR7480) {
    const matRef = doc(collection(db, 'materiais'));
    batch.set(matRef, {
      obra_id: obraRef.id,
      nome: `Ferro ${bitola.bitolaMm.toFixed(1)} mm (${bitola.aco})`,
      categoria: 'ferro',
      unidade: 'kg',
      estoque_atual: 0,
      estoque_minimo: 30,
      bitola_mm: bitola.bitolaMm,
      kg_por_metro: bitola.kgPorMetro,
      comprimento_barra_m: 12,
      updated_at: serverTimestamp(),
    });
  }

  await batch.commit();
  return obraRef.id;
}

export async function cadastrarMaterial(params: {
  obraId: string;
  nome: string;
  categoria: CategoriaMaterial;
  unidade: string;
  estoqueAtual: number;
  estoqueMinimo: number;
}) {
  await addDoc(collection(db, 'materiais'), {
    obra_id: params.obraId,
    nome: params.nome.trim(),
    categoria: params.categoria,
    unidade: params.unidade.trim() || 'un',
    estoque_atual: Number(params.estoqueAtual.toFixed(3)),
    estoque_minimo: Number(params.estoqueMinimo.toFixed(3)),
    bitola_mm: null,
    kg_por_metro: null,
    comprimento_barra_m: null,
    updated_at: serverTimestamp(),
  });
}

export async function registrarMovimentacao(params: {
  obraId: string;
  materialId: string;
  materialNome: string;
  tipo: TipoMovimentacao;
  quantidade: number;
  observacao?: string;
  userId: string;
  estoqueAtualCache?: number;
}) {
  const qtd = Number(params.quantidade.toFixed(3));
  const materialRef = doc(db, 'materiais', params.materialId);
  const movRef = doc(collection(db, 'movimentacoes'));

  // Sem internet: permite entrada/saída com increment() enfileirado localmente
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (params.tipo === 'ajuste_contagem') {
      throw new Error(
        'O ajuste por contagem precisa de internet para evitar conflito com outro usuário.'
      );
    }

    const delta = params.tipo === 'entrada' ? qtd : -qtd;
    const base = typeof params.estoqueAtualCache === 'number' ? params.estoqueAtualCache : null;
    const batch = writeBatch(db);

    batch.update(materialRef, {
      estoque_atual: increment(delta),
      updated_at: serverTimestamp(),
    });

    batch.set(movRef, {
      obra_id: params.obraId,
      material_id: params.materialId,
      material_nome: params.materialNome,
      tipo: params.tipo,
      quantidade: qtd,
      saldo_anterior: base,
      saldo_novo: base !== null ? Number((base + delta).toFixed(3)) : null,
      diferenca: delta,
      observacao: params.observacao ? `${params.observacao} (offline)` : 'Lançamento offline',
      created_by: params.userId,
      created_at: serverTimestamp(),
    });

    await batch.commit();
    return;
  }

  // Com internet: transação atômica no servidor
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(materialRef);
    if (!snap.exists()) throw new Error('Material não encontrado.');

    const atual = Number(snap.data().estoque_atual ?? 0);
    let novo = atual;
    let diferenca = 0;

    if (params.tipo === 'entrada') {
      novo = atual + qtd;
      diferenca = qtd;
    } else if (params.tipo === 'saida') {
      novo = atual - qtd;
      diferenca = -qtd;
    } else {
      novo = qtd;
      diferenca = qtd - atual;
    }

    tx.update(materialRef, {
      estoque_atual: Number(novo.toFixed(3)),
      updated_at: serverTimestamp(),
    });

    tx.set(movRef, {
      obra_id: params.obraId,
      material_id: params.materialId,
      material_nome: params.materialNome,
      tipo: params.tipo,
      quantidade: qtd,
      saldo_anterior: Number(atual.toFixed(3)),
      saldo_novo: Number(novo.toFixed(3)),
      diferenca: Number(diferenca.toFixed(3)),
      observacao: params.observacao ?? '',
      created_by: params.userId,
      created_at: serverTimestamp(),
    });
  });
}

export async function marcarPedidoEntregue(params: {
  pedidoId: string;
  userId: string;
}) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Conecte-se à internet para confirmar entrega e somar no estoque.');
  }

  const pedidoRef = doc(db, 'pedidos', params.pedidoId);

  await runTransaction(db, async (tx) => {
    const pedidoSnap = await tx.get(pedidoRef);
    if (!pedidoSnap.exists()) throw new Error('Pedido não encontrado.');

    const pedido = pedidoSnap.data();
    if (pedido.status === 'entregue') return;

    const materialRef = doc(db, 'materiais', pedido.material_id);
    const materialSnap = await tx.get(materialRef);
    if (!materialSnap.exists()) throw new Error('Material vinculado não encontrado.');

    const atual = Number(materialSnap.data().estoque_atual ?? 0);
    const qtd = Number(pedido.quantidade ?? 0);
    const novo = Number((atual + qtd).toFixed(3));
    const movRef = doc(collection(db, 'movimentacoes'));

    tx.update(pedidoRef, {
      status: 'entregue',
      entregue_em: serverTimestamp(),
    });

    tx.update(materialRef, {
      estoque_atual: novo,
      updated_at: serverTimestamp(),
    });

    tx.set(movRef, {
      obra_id: pedido.obra_id,
      material_id: pedido.material_id,
      material_nome: pedido.material_nome ?? materialSnap.data().nome ?? 'Material',
      tipo: 'entrada',
      quantidade: qtd,
      saldo_anterior: Number(atual.toFixed(3)),
      saldo_novo: novo,
      diferenca: qtd,
      observacao: `Entrada automática do pedido #${params.pedidoId.slice(0, 6)}`,
      created_by: params.userId,
      created_at: serverTimestamp(),
    });
  });
}