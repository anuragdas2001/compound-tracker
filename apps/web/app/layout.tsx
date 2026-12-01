import type { Metadata } from 'next';
import { Instrument_Sans, JetBrains_Mono, Outfit } from 'next/font/google';
import './globals.css';
import { Providers } from '../providers/provider';
import { SidebarWrapper } from '../components/sidebar-wrapper';
import { CustomToaster } from '../components/toaster';

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Habitly — Daily Habit & Goal Tracker',
  description: 'Track habits, build momentum, and compound your daily success.',
  icons: {
    icon: '/habitly-mark.png',
    apple: '/habitly-mark.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${outfit.variable} ${instrumentSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(t==='light'){document.documentElement.classList.remove('dark')}else{document.documentElement.classList.add('dark')}}catch(e){}})()`,
          }}
        />
      </head>
      <body className="min-h-screen bg-[var(--c-bg)] text-[var(--c-text)] antialiased transition-colors duration-300">
        <div className="grid-background" aria-hidden="true" />
        <div className="hero-glow" aria-hidden="true" />
        <Providers>
          <SidebarWrapper>{children}</SidebarWrapper>
        </Providers>
        <CustomToaster />
      </body>
    </html>
  );
}
