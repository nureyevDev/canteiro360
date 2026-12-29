import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
});

export const metadata: Metadata = {
  title: 'Canteiro360 — Gestão de Obra',
  description:
    'Controle em tempo real de estoque, ferro NBR 7480, pedidos, efetivo, diárias e quentinhas.',
  applicationName: 'Canteiro360',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Canteiro360°',
  },
};

export const viewport: Viewport = {
  themeColor: '#013273',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={jakarta.variable}>
      <body className="font-sans antialiased selection:bg-amber-200">{children}</body>
    </html>
  );
}