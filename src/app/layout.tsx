import type { Metadata } from "next";
import { Manrope, Space_Mono, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { AsterRuntime } from "@/components/aster-runtime";
import { LocaleProvider } from "@/lib/locale";
import { getRequestLocale } from "@/lib/locale-server";
// Aster typography: Manrope for interface text, Space Mono for measurements.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const notoBengali = Noto_Sans_Bengali({
  variable: "--font-noto-bengali",
  subsets: ["bengali"],
  display: "swap",
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
});

// Applies the saved theme before first paint (light by default) so the page
// never flashes the wrong colors. Kept in sync with src/lib/theme.ts.
const THEME_INIT_SCRIPT = `
  try {
    var t = localStorage.getItem('chash-orbit-theme');
    document.documentElement.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light');
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
`;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const isBangla = locale === 'bn-BD';
  const title = isBangla
    ? 'চাষ অরবিট — পৃথিবী থেকে খামারের সিদ্ধান্ত ব্যবস্থা'
    : 'Chash Orbit — Earth to farm decision system';
  const description = isBangla
    ? 'চাষ অরবিট NASA-র পৃথিবী পর্যবেক্ষণ তথ্য থেকে ক্ষেতভিত্তিক ফসল ও পর্যায়ক্রমের সুপারিশ তৈরি করে। আপনার ক্ষেতের জন্য স্বচ্ছ চার বছরের পরিকল্পনা পান।'
    : 'Chash Orbit turns NASA Earth-observation data into field-level crop and rotation recommendations. Explore a transparent four-year plan for your field.';
  const openGraphDescription = isBangla
    ? 'NASA-র পৃথিবী পর্যবেক্ষণ তথ্যনির্ভর ক্ষেত থেকে খামারের সিদ্ধান্ত ব্যবস্থা।'
    : 'Earth-to-farm decision system powered by NASA Earth-observation data.';

  return {
    title,
    description,
    keywords: isBangla
      ? ['NASA', 'চাষ অরবিট', 'ফসল পর্যায়ক্রম', 'কৃষি', 'পৃথিবী পর্যবেক্ষণ']
      : ['NASA', 'Chash Orbit', 'crop rotation', 'precision agriculture', 'Earth observation'],
    authors: [{ name: 'Chash Orbit — NASA Space Apps Challenge' }],
    icons: { icon: './Logo.svg' },
    openGraph: {
      title: isBangla ? 'চাষ অরবিট' : 'Chash Orbit',
      description: openGraphDescription,
      locale: isBangla ? 'bn_BD' : 'en_US',
      type: 'website',
    },
    twitter: {
      card: 'summary',
      title,
      description: openGraphDescription,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getRequestLocale();
  return (
    <html
      lang={locale}
      dir="ltr"
      data-theme="light"
      className={`notranslate ${manrope.variable} ${spaceMono.variable} ${notoBengali.variable}`}
      translate="no"
      suppressHydrationWarning
    >
      <head>
        <meta name="google" content="notranslate" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if (typeof window !== 'undefined') {
                var origRemoveChild = Node.prototype.removeChild;
                Node.prototype.removeChild = function(child) {
                  if (child.parentNode !== this) {
                    return child.parentNode ? child.parentNode.removeChild(child) : child;
                  }
                  return origRemoveChild.apply(this, arguments);
                };
                var origInsertBefore = Node.prototype.insertBefore;
                Node.prototype.insertBefore = function(newNode, refNode) {
                  if (refNode && refNode.parentNode !== this) {
                    return refNode.parentNode ? refNode.parentNode.insertBefore(newNode, refNode) : this.appendChild(newNode);
                  }
                  return origInsertBefore.apply(this, arguments);
                };
              }
            `,
          }}
        />
      </head>
      <body
        className={`antialiased bg-background text-foreground min-h-screen flex flex-col`}
      >
        <LocaleProvider initialLocale={locale}>
          {children}
          <Toaster />
          <AsterRuntime />
        </LocaleProvider>
      </body>
    </html>
  );
}
