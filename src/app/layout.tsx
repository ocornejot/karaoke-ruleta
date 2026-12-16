import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Geist } from 'next/font/google';
import './globals.css';

const display = Bricolage_Grotesque({ variable: '--font-display', subsets: ['latin'] });
const body = Geist({ variable: '--font-body', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Karaoke Ruleta',
  description: 'Karaoke en familia: la ruleta elige quién canta.',
};

export const viewport: Viewport = { themeColor: '#14081f' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
