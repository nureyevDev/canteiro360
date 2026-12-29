'use client';

import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { HardHat, Loader2 } from 'lucide-react';
import { auth, db } from '@/lib/firebase';
import { criarObraInicial } from '@/lib/obraService';
import { timestampToMillis } from '@/lib/utils';
import { AppShell, type Aba } from '@/components/AppShell';
import { AuthGate } from '@/components/AuthGate';
import { DashboardResumo } from '@/components/DashboardResumo';
import { MateriaisPanel } from '@/components/MateriaisPanel';
import { FerroPanel } from '@/components/FerroPanel';
import { PedidosPanel } from '@/components/PedidosPanel';
import { EfetivoPanel } from '@/components/EfetivoPanel';
import { QuentinhasPanel } from '@/components/QuentinhasPanel';
import { NovaObraModal } from '@/components/NovaObraModal';
import type {
  Material,
  Movimentacao,
  Obra,
  PedidoCompra,
  Presenca,
  Profile,
  QuentinhasRegistro,
  Trabalhador,
} from '@/types/obra';

const STORAGE_OBRA_KEY = 'canteiro360_obra_id';

export default function HomePage() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);

  const [obras, setObras] = useState<Obra[]>([]);
  const [selectedObraId, setSelectedObraId] = useState('');
  const [obraLoaded, setObraLoaded] = useState(false);
  const [showNovaObra, setShowNovaObra] = useState(false);
  const [aba, setAba] = useState<Aba>('resumo');

  // Form da primeira obra
  const [novaObraNome, setNovaObraNome] = useState('Obra Principal');
  const [novaObraEnd, setNovaObraEnd] = useState('');
  const [criandoObra, setCriandoObra] = useState(false);

  // Dados em tempo real da obra selecionada
  const [materiais, setMateriais] = useState<Material[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
  const [pedidos, setPedidos] = useState<PedidoCompra[]>([]);
  const [trabalhadores, setTrabalhadores] = useState<Trabalhador[]>([]);
  const [presencas, setPresencas] = useState<Presenca[]>([]);
  const [quentinhas, setQuentinhas] = useState<QuentinhasRegistro[]>([]);

  const obraAtiva = obras.find((o) => o.id === selectedObraId) ?? obras[0] ?? null;

  function limparDadosObra() {
    setMateriais([]);
    setMovimentacoes([]);
    setPedidos([]);
    setTrabalhadores([]);
    setPresencas([]);
    setQuentinhas([]);
  }

  function handleSelectObra(obraId: string) {
    if (obraId === selectedObraId) return;
    setSelectedObraId(obraId);
    limparDadosObra();
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_OBRA_KEY, obraId);
    }
  }

  // 1. Sessão Firebase Auth
  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setProfile(null);
        setProfileMissing(false);
        setObras([]);
        setSelectedObraId('');
        setObraLoaded(false);
        limparDadosObra();
      }
    });
  }, []);

  // 2. Perfil do usuário em tempo real
  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      doc(db, 'profiles', user.uid),
      (snap) => {
        if (snap.exists()) {
          setProfile({ id: snap.id, ...(snap.data() as Omit<Profile, 'id'>) });
          setProfileMissing(false);
        } else {
          setProfile(null);
          setProfileMissing(true);
        }
      },
      () => {
        setProfile(null);
        setProfileMissing(true);
      }
    );
  }, [user]);

  // 3. Todas as obras ativas em tempo real
  useEffect(() => {
    if (!profile) return;
    const q = query(collection(db, 'obras'), where('ativa', '==', true));
    return onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Obra, 'id'>) }))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

      setObras(list);
      setSelectedObraId((prev) => {
        if (prev && list.some((o) => o.id === prev)) return prev;
        const saved =
          typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_OBRA_KEY) : null;
        if (saved && list.some((o) => o.id === saved)) return saved;
        return list[0]?.id ?? '';
      });
      setObraLoaded(true);
    });
  }, [profile]);

  // 4. Assinaturas em tempo real da obra selecionada
  useEffect(() => {
    if (!obraAtiva?.id) return;
    const oid = obraAtiva.id;

    const unsubMat = onSnapshot(
      query(collection(db, 'materiais'), where('obra_id', '==', oid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Material, 'id'>) }))
          .sort((a, b) => a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome));
        setMateriais(list);
      }
    );

    const unsubMov = onSnapshot(
      query(collection(db, 'movimentacoes'), where('obra_id', '==', oid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Movimentacao, 'id'>) }))
          .sort((a, b) => timestampToMillis(b.created_at) - timestampToMillis(a.created_at));
        setMovimentacoes(list);
      }
    );

    const unsubPed = onSnapshot(
      query(collection(db, 'pedidos'), where('obra_id', '==', oid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PedidoCompra, 'id'>) }))
          .sort((a, b) => timestampToMillis(b.created_at) - timestampToMillis(a.created_at));
        setPedidos(list);
      }
    );

    const unsubTrab = onSnapshot(
      query(collection(db, 'trabalhadores'), where('obra_id', '==', oid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Trabalhador, 'id'>) }))
          .filter((t) => t.ativo !== false)
          .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
        setTrabalhadores(list);
      }
    );

    const unsubPres = onSnapshot(
      query(collection(db, 'presencas'), where('obra_id', '==', oid)),
      (snap) => {
        setPresencas(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Presenca, 'id'>) }))
        );
      }
    );

    const unsubQuent = onSnapshot(
      query(collection(db, 'quentinhas'), where('obra_id', '==', oid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<QuentinhasRegistro, 'id'>) }))
          .sort((a, b) => b.data.localeCompare(a.data));
        setQuentinhas(list);
      }
    );

    return () => {
      unsubMat();
      unsubMov();
      unsubPed();
      unsubTrab();
      unsubPres();
      unsubQuent();
    };
  }, [obraAtiva?.id]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9]">
        <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
      </div>
    );
  }

  if (!user) return <AuthGate />;

  if (profileMissing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
          <h1 className="font-bold text-lg text-slate-900">Perfil ainda não liberado</h1>
          <p className="text-sm text-slate-600">
            No Firestore, crie um documento na coleção <strong>profiles</strong> com o ID abaixo
            e os campos <code>nome</code> e <code>role</code> (<code>admin</code>,{' '}
            <code>encarregado</code> ou <code>visualizador</code>):
          </p>
          <code className="block rounded-xl bg-slate-100 p-3 text-xs break-all select-all">
            {user.uid}
          </code>
          <button
            onClick={() => signOut(auth)}
            className="w-full rounded-xl bg-slate-900 text-white py-2.5 text-sm font-semibold"
          >
            Sair
          </button>
        </div>
      </div>
    );
  }

  if (!profile || !obraLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9]">
        <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
      </div>
    );
  }

  // Tela inicial se ainda não existir nenhuma obra ativa
  if (!obraAtiva) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-7 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 flex items-center justify-center">
              <HardHat className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg text-slate-900">Bem-vindo ao Canteiro360</h1>
              <p className="text-xs text-slate-500">Nenhuma obra ativa cadastrada</p>
            </div>
          </div>

          {profile.role === 'admin' ? (
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setCriandoObra(true);
                try {
                  const id = await criarObraInicial(novaObraNome, novaObraEnd);
                  handleSelectObra(id);
                } catch (err: unknown) {
                  alert(err instanceof Error ? err.message : 'Erro ao criar obra.');
                } finally {
                  setCriandoObra(false);
                }
              }}
            >
              <input
                required
                value={novaObraNome}
                onChange={(e) => setNovaObraNome(e.target.value)}
                placeholder="Nome da obra"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
              />
              <input
                value={novaObraEnd}
                onChange={(e) => setNovaObraEnd(e.target.value)}
                placeholder="Endereço da obra"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
              />
              <button
                disabled={criandoObra}
                type="submit"
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-3 text-sm"
              >
                {criandoObra
                  ? 'Criando estrutura...'
                  : 'Criar obra + materiais e tabela NBR 7480'}
              </button>
            </form>
          ) : (
            <p className="text-sm text-slate-600">
              Aguarde o administrador criar a obra principal.
            </p>
          )}
        </div>
      </div>
    );
  }

  const canEdit = profile.role === 'admin' || profile.role === 'encarregado';
  const canCreateObra = profile.role === 'admin';
  const ferros = materiais.filter((m) => m.categoria === 'ferro');
  const alertasEstoque = materiais.filter(
    (m) => Number(m.estoque_atual) <= Number(m.estoque_minimo)
  ).length;
  const pedidosAbertos = pedidos.filter(
    (p) => p.status === 'pendente' || p.status === 'aprovado'
  ).length;

  return (
    <>
      <AppShell
        appName="Canteiro360"
        obras={obras}
        obraAtivaId={obraAtiva.id}
        onSelectObra={handleSelectObra}
        onOpenNovaObra={() => setShowNovaObra(true)}
        canCreateObra={canCreateObra}
        usuarioNome={profile.nome}
        role={profile.role}
        aba={aba}
        alertasEstoque={alertasEstoque}
        pedidosAbertos={pedidosAbertos}
        onChangeAba={setAba}
        onLogout={() => signOut(auth)}
      >
        {aba === 'resumo' && (
          <DashboardResumo
            materiais={materiais}
            movimentacoes={movimentacoes}
            pedidos={pedidos}
            presencas={presencas}
            quentinhas={quentinhas}
            onNavigate={setAba}
          />
        )}
        {aba === 'materiais' && (
          <MateriaisPanel
            key={obraAtiva.id}
            obraId={obraAtiva.id}
            userId={user.uid}
            materiais={materiais}
            pedidos={pedidos}
            canEdit={canEdit}
          />
        )}
        {aba === 'ferro' && (
          <FerroPanel
            key={obraAtiva.id}
            obraId={obraAtiva.id}
            userId={user.uid}
            ferros={ferros}
            canEdit={canEdit}
          />
        )}
        {aba === 'pedidos' && (
          <PedidosPanel
            key={obraAtiva.id}
            obraId={obraAtiva.id}
            userId={user.uid}
            materiais={materiais}
            pedidos={pedidos}
            canEdit={canEdit}
          />
        )}
        {aba === 'efetivo' && (
          <EfetivoPanel
            key={obraAtiva.id}
            obraId={obraAtiva.id}
            trabalhadores={trabalhadores}
            presencas={presencas}
            canEdit={canEdit}
          />
        )}
        {aba === 'quentinhas' && (
          <QuentinhasPanel
            key={obraAtiva.id}
            obraId={obraAtiva.id}
            userId={user.uid}
            registros={quentinhas}
            canEdit={canEdit}
          />
        )}
      </AppShell>

      <NovaObraModal
        open={showNovaObra}
        onClose={() => setShowNovaObra(false)}
        onCreated={handleSelectObra}
      />
    </>
  );
}