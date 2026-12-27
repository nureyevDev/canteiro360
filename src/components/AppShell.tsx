'use client';

import { useSyncExternalStore } from 'react';

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getServerSnapshot() {
  return true;
}
import {
  HardHat,
  LayoutDashboard,
  LogOut,
  Package,
  Ruler,
  ShoppingCart,
  Users,
  UtensilsCrossed,
  Wifi,
  WifiOff,
} from 'lucide-react';

export type Aba = 'resumo' | 'materiais' | 'ferro' | 'pedidos' | 'efetivo' | 'quentinhas';

interface Props {
  appName?: string;
  obraNome: string;
  usuarioNome: string;
  role: string;
  aba: Aba;
  alertasEstoque: number;
  pedidosAbertos: number;
  onChangeAba: (aba: Aba) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: Aba;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'resumo', label: 'Visão Geral', shortLabel: 'Início', icon: LayoutDashboard },
  { id: 'materiais', label: 'Estoque', shortLabel: 'Estoque', icon: Package },
  { id: 'ferro', label: 'Ferro (NBR 7480)', shortLabel: 'Ferro', icon: Ruler },
  { id: 'pedidos', label: 'Pedidos', shortLabel: 'Pedidos', icon: ShoppingCart },
  { id: 'efetivo', label: 'Efetivo & Diárias', shortLabel: 'Efetivo', icon: Users },
  { id: 'quentinhas', label: 'Quentinhas', shortLabel: 'Comida', icon: UtensilsCrossed },
];

export function AppShell({
  appName = 'Canteiro360',
  obraNome,
  usuarioNome,
  role,
  aba,
  alertasEstoque,
  pedidosAbertos,
  onChangeAba,
  onLogout,
  children,
}: Props) {
const online = useSyncExternalStore(
  subscribeOnline,
  getOnlineSnapshot,
  getServerSnapshot
);

  const badgeFor = (id: Aba) => {
    if (id === 'materiais' && alertasEstoque > 0) return alertasEstoque;
    if (id === 'pedidos' && pedidosAbertos > 0) return pedidosAbertos;
    return 0;
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6F9]">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-950 text-white p-4">
        <div className="flex items-center gap-3 px-2 py-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/20">
            <HardHat className="w-5 h-5 text-slate-950" />
          </div>
          <div className="min-w-0">
            <h1 className="font-extrabold text-lg tracking-tight leading-none">{appName}</h1>
            <p className="text-[11px] text-slate-400 mt-1 truncate max-w-[155px]">{obraNome}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const ativo = aba === item.id;
            const badge = badgeFor(item.id);
            return (
              <button
                key={item.id}
                onClick={() => onChangeAba(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  ativo
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {badge > 0 && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      ativo ? 'bg-slate-950 text-amber-400' : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 pt-4 mt-4 space-y-3">
          <div className="flex items-center gap-2.5 px-2">
            <div className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center text-sm font-bold text-amber-400">
              {usuarioNome.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{usuarioNome}</p>
              <p className="text-[11px] text-slate-400 uppercase tracking-wider">{role}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 text-xs text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 py-2 rounded-xl transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Sair da conta
          </button>
        </div>
      </aside>

      {/* Conteúdo */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-8 h-16 flex items-center justify-between">
          <div className="min-w-0">
            <h2 className="font-bold text-slate-900 text-base lg:text-lg truncate">
              {NAV_ITEMS.find((n) => n.id === aba)?.label}
            </h2>
            <p className="text-xs text-slate-500 truncate lg:hidden">
              {appName} • {obraNome}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
                online
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              }`}
            >
              {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {online ? 'Online' : 'Offline (salvo local)'}
              </span>
            </span>
            <button
              onClick={onLogout}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
              aria-label="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Bottom Navigation Mobile */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-1 py-1.5 grid grid-cols-6">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const ativo = aba === item.id;
          const badge = badgeFor(item.id);
          return (
            <button
              key={item.id}
              onClick={() => onChangeAba(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition ${
                ativo ? 'text-amber-600' : 'text-slate-500'
              }`}
            >
              <div className={`p-1 rounded-lg ${ativo ? 'bg-amber-100 text-amber-700' : ''}`}>
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold">{item.shortLabel}</span>
              {badge > 0 && (
                <span className="absolute top-0.5 right-2.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}