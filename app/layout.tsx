import type { Metadata } from 'next';
import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-fraunces',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Grainfree Table',
  description:
    'Shared household meal planner for strictly gluten-free, celiac-safe meal ideas, taste swipe profiles, smart compromise tips, and on-demand recipes.',
  openGraph: {
    title: 'Grainfree Table',
    description:
      'Shared household meal planner for strictly gluten-free, celiac-safe meal ideas, taste swipe profiles, smart compromise tips, and on-demand recipes.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Grainfree Table',
    description:
      'Shared household meal planner for strictly gluten-free, celiac-safe meal ideas, taste swipe profiles, smart compromise tips, and on-demand recipes.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${plusJakartaSans.variable}`}>
      <body suppressHydrationWarning className="min-h-screen bg-[#FAF9F6] text-[#1C211D] antialiased">
        {children}
      </body>
    </html>
  );
}
