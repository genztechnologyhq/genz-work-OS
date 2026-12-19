import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { Inter, JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from 'next/font/google';
import { Toaster } from 'sonner';

import { PwaProvider } from '@/components/pwa/pwa-install';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['400', '500'],
  style: ['italic'],
  variable: '--font-newsreader',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'GenZ Work OS',
    template: '%s · GenZ Work OS',
  },
  description: 'Possibility, Made Real. Internal operating platform for the GenZ Technology team.',
  applicationName: 'GenZ Work OS',
  appleWebApp: {
    capable: true,
    title: 'GenZ Work OS',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#120A19' },
    { media: '(prefers-color-scheme: light)', color: '#F7F5FA' },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const theme = cookieStore.get('genz-theme')?.value;
  // Nocturnal Aubergine Velvet (Dark Mode) is the official GenZ brand default
  const isDark = theme !== 'light';

  return (
    <html
      lang="en"
      className={`${isDark ? 'dark ' : ''}${jakarta.variable} ${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-genz-soft-white text-genz-dark-text min-h-screen">
        <PwaProvider>
          {children}
          <Toaster position="bottom-right" richColors closeButton />
        </PwaProvider>
      </body>
    </html>
  );
}
