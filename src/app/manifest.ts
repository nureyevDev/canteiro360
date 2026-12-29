import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Canteiro360° — Gestão de Obra',
    short_name: 'Canteiro360°',
    description:
      'Controle completo da obra em tempo real: estoque, aço NBR 7480, pedidos, efetivo e alimentação.',
    start_url: '/',
    display: 'standalone',
    background_color: '#013273',
    theme_color: '#013273',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}