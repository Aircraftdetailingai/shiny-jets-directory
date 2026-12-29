import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { HOME_DESCRIPTION, HOME_TITLE } from "@/lib/homepage";
import "./globals.css";
import SentryClientInit from "@/components/SentryClientInit";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-poppins",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://directory.shinyjets.com';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'Shiny Jets Directory',
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: [{ url: '/logos/shiny-jets-dark.png', alt: 'Shiny Jets' }],
  },
  twitter: { card: 'summary', title: HOME_TITLE, description: HOME_DESCRIPTION },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${poppins.variable} font-sans antialiased`}>
        <SentryClientInit />
        {children}
      </body>
    </html>
  );
}
