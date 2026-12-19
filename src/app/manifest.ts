import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/overview',
    name: 'GenZ Work OS',
    short_name: 'GenZ OS',
    description:
      'Possibility, Made Real. Internal operating platform for the GenZ Technology team.',
    start_url: '/overview',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#120A19',
    theme_color: '#120A19',
    categories: ['productivity', 'business'],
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
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
