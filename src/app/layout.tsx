import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MyMeds',
  description: 'Keep track of your medicines, doses, pickups, and prescription renewals.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FAF8F8',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAF8F8] text-[#1F1D20] antialiased selection:bg-[#FDECE7] selection:text-[#1F1D20]">
        {children}
      </body>
    </html>
  );
}
