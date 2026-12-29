'use client';

import { useState } from 'react';
import { HardHat, X } from 'lucide-react';
import { criarObraInicial } from '@/lib/obraService';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (obraId: string) => void;
}

export function NovaObraModal({ open, onClose, onCreated }: Props) {
  const [nome, setNome] = useState('');
  const [endereco, setEndereco] = useState('');
  const [salvando, setSalvando] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    setSalvando(true);
    try {
      const novaId = await criarObraInicial(nome, endereco);
      setNome('');
      setEndereco('');
      onCreated(novaId);
      onClose();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao cadastrar obra.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center shrink-0">
              <HardHat className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h2 className="font-extrabold text-slate-900 text-lg leading-tight">
                Cadastrar nova obra
              </h2>
              <p className="text-xs text-slate-500">
                Já cria estoque base e tabela NBR 7480
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Nome da obra</label>
            <input
              required
              autoFocus
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Residencial Sol Nascente"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Endereço (opcional)
            </label>
            <input
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Rua, bairro, cidade"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              disabled={salvando}
              type="submit"
              className="flex-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 text-sm transition disabled:opacity-60"
            >
              {salvando ? 'Criando...' : 'Criar obra'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}