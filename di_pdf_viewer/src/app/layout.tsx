import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import { ReactNode } from 'react';

import logo from '~/assets/svg/di-pdf-logo-v2.svg';
import { THEME_INIT_SCRIPT } from '~/constants/theme';
import '~/index.css';

import { Providers } from './providers';

const montserrat = Montserrat({ subsets: ['latin', 'vietnamese'], variable: '--font-montserrat', display: 'swap' });

export const metadata: Metadata = {
  title: 'DI-PDF',
  description: 'DI-PDF (Document Interface): view, annotate and share PDF documents.',
  icons: { icon: { url: logo.src, type: 'image/svg+xml' } },
  manifest: '/manifest.json',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme script sets the `dark` class and color-scheme on <html> before hydration.
    <html lang="en" className={montserrat.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
