import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Yours — Private Chat',
    short_name: 'Yours',
    description: 'A private, warm, real-time chat app for two.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FFF6F7',
    theme_color: '#A23353',
    orientation: 'portrait',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
