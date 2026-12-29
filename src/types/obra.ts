export type Role = 'admin' | 'encarregado' | 'visualizador';

export type CategoriaMaterial =
  | 'cimento'
  | 'areia'
  | 'pedra'
  | 'bloco'
  | 'tijolo'
  | 'ferro'
  | 'ferramenta'
  | 'outros';

export interface Profile {
  id: string;
  nome: string;
  role: Role;
  email?: string;
}

export interface Obra {
  id: string;
  nome: string;
  endereco?: string;
  ativa: boolean;
}

export interface Material {
  id: string;
  obra_id: string;
  nome: string;
  categoria: CategoriaMaterial;
  unidade: string;
  estoque_atual: number;
  estoque_minimo: number;
  bitola_mm?: number | null;
  kg_por_metro?: number | null;
  comprimento_barra_m?: number | null;
  updated_at?: unknown;
}

export type TipoMovimentacao = 'entrada' | 'saida' | 'ajuste_contagem';

export interface Movimentacao {
  id: string;
  obra_id: string;
  material_id: string;
  material_nome?: string;
  tipo: TipoMovimentacao;
  quantidade: number;
  saldo_anterior: number | null;
  saldo_novo: number | null;
  diferenca: number | null;
  observacao: string;
  created_by: string;
  created_at?: unknown;
}

export type StatusPedido = 'pendente' | 'aprovado' | 'entregue' | 'cancelado';

export interface PedidoCompra {
  id: string;
  obra_id: string;
  material_id: string;
  material_nome: string;
  material_unidade: string;
  quantidade: number;
  status: StatusPedido;
  observacao: string;
  created_by: string;
  created_at?: unknown;
  entregue_em?: unknown;
}

export type TipoTrabalhador = 'fixo' | 'operador' | 'cacambeiro' | 'visitante';

export interface Trabalhador {
  id: string;
  obra_id: string;
  nome: string;
  funcao: string;
  tipo: TipoTrabalhador;
  valor_diaria: number;
  ativo: boolean;
}

export type TipoChavePix = 'cpf' | 'cnpj' | 'celular' | 'email' | 'aleatoria';

export interface Trabalhador {
  id: string;
  obra_id: string;
  nome: string;
  funcao: string;
  tipo: TipoTrabalhador;
  valor_diaria: number;
  ativo: boolean;
  pix_tipo?: TipoChavePix;
  pix_chave?: string;
}

export type StatusPresenca = 'presente' | 'meia' | 'falta';

export interface Presenca {
  id: string;
  obra_id: string;
  trabalhador_id: string;
  data: string; // YYYY-MM-DD
  status: StatusPresenca;
  valor_diaria_registrado: number;
  observacao?: string;
}

export interface QuentinhasRegistro {
  id: string;
  obra_id: string;
  data: string; // YYYY-MM-DD
  quantidade: number;
  valor_unitario: number;
  fornecedor: string;
  observacao?: string;
}