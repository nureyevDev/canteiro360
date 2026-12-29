'use client';

import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import { Eye, EyeOff, Loader2, Shield, UserPlus, Users } from 'lucide-react';
import { db } from '@/lib/firebase';
import { criarUsuario } from '@/lib/userService';
import type { Profile, Role } from '@/types/obra';

const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrador',
  encarregado: 'Encarregado',
  visualizador: 'Visualizador',
};

interface Props {
  /** UID do admin logado — não permite alterar o próprio role por engano */
  currentUserId: string;
}

export function UsuariosPanel({ currentUserId }: Props) {
  const [lista, setLista] = useState<Profile[]>([]);
  const [carregando, setCarregando] = useState(true);

  // formulário
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [role, setRole] = useState<Role>('encarregado');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'profiles'), orderBy('nome'));
    return onSnapshot(
      q,
      (snap) => {
        setLista(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Profile, 'id'>) }))
        );
        setCarregando(false);
      },
      () => setCarregando(false)
    );
  }, []);

  async function handleCriar(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    setOk('');
    setSalvando(true);
    try {
      const criado = await criarUsuario({ nome, email, senha, role });
      setOk(`Usuário ${criado.nome} (${criado.email}) criado com sucesso.`);
      setNome('');
      setEmail('');
      setSenha('');
      setRole('encarregado');
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : 'Erro ao criar usuário.');
    } finally {
      setSalvando(false);
    }
  }

  async function alterarRole(uid: string, novaRole: Role) {
    if (uid === currentUserId) {
      alert('Você não pode alterar o próprio perfil aqui.');
      return;
    }
    try {
      await updateDoc(doc(db, 'profiles', uid), { role: novaRole });
    } catch {
      alert('Não foi possível alterar o papel.');
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center">
          <Users className="w-5 h-5 text-amber-400" />
        </div>
        <div>
          <h2 className="font-extrabold text-slate-900 text-lg">Usuários do sistema</h2>
          <p className="text-xs text-slate-500">
            Só o administrador cadastra e define o acesso
          </p>
        </div>
      </div>

      {/* Formulário de cadastro */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <UserPlus className="w-4 h-4 text-amber-600" />
          Novo usuário
        </div>

        <form onSubmit={handleCriar} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Nome</label>
              <input
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Nome completo"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:bg-white focus:border-amber-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">E-mail</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@empresa.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:bg-white focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Senha inicial</label>
              <div className="relative">
                <input
                  required
                  type={mostrarSenha ? 'text' : 'password'}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  minLength={6}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 pr-10 text-sm outline-none focus:bg-white focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 p-1"
                  aria-label="Mostrar senha"
                >
                  {mostrarSenha ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Papel</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:bg-white focus:border-amber-500"
              >
                <option value="encarregado">Encarregado</option>
                <option value="admin">Administrador</option>
                <option value="visualizador">Visualizador</option>
              </select>
            </div>
          </div>

          {erro && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
              {erro}
            </div>
          )}
          {ok && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800">
              {ok}
            </div>
          )}

          <button
            type="submit"
            disabled={salvando}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 text-white px-5 py-2.5 text-sm font-bold hover:bg-slate-800 disabled:opacity-60"
          >
            {salvando ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Criando...
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" /> Cadastrar usuário
              </>
            )}
          </button>
        </form>
      </section>

      {/* Lista */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-2">
          <Shield className="w-4 h-4 text-slate-500" />
          <h3 className="font-bold text-sm text-slate-800">
            Usuários cadastrados ({lista.length})
          </h3>
        </div>

        {carregando ? (
          <div className="p-8 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
          </div>
        ) : lista.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">Nenhum perfil encontrado.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {lista.map((u) => (
              <li
                key={u.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-slate-900 truncate">
                    {u.nome}
                    {u.id === currentUserId && (
                      <span className="ml-2 text-[10px] font-bold uppercase text-amber-600">
                        você
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{u.email ?? u.id}</p>
                </div>
                <select
                  value={u.role}
                  disabled={u.id === currentUserId}
                  onChange={(e) => alterarRole(u.id, e.target.value as Role)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 disabled:opacity-50"
                >
                  {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-[11px] text-slate-400 leading-relaxed">
        O usuário recebe o e-mail e a senha inicial que você definir. Oriente-o a trocar a
        senha no primeiro acesso (Firebase Auth → redefinição por e-mail, se quiser ativar
        depois).
      </p>
    </div>
  );
}