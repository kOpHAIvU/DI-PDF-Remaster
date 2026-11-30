import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import { ReactNode } from 'react';

import '~/index.css';

import { Providers } from './providers';

const montserrat = Montserrat({ subsets: ['latin', 'vietnamese'], variable: '--font-montserrat', display: 'swap' });

export const metadata: Metadata = {
  title: 'DI PDF',
  description: 'View, annotate and share PDF documents.',
  icons: { icon: '/logo.png', apple: '/logo.png' },
  manifest: '/manifest.json',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={montserrat.variable}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
