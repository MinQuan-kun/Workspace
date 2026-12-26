import type { Metadata } from "next";
import {
  Space_Grotesk,
  Inter,
  JetBrains_Mono,
  Press_Start_2P,
} from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { CONTACT_INFO } from "@/data/portfolio";
import { getSiteUrl } from "@/lib/site";
import "../globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin", "vietnamese"],
  variable: "--font-space-grotesk",
  weight: ["500", "600", "700"],
});

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  weight: ["400", "500", "600"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600"],
});

const pressStart2P = Press_Start_2P({
  subsets: ["latin"],
  variable: "--font-pixel",
  weight: "400",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  const siteUrl = getSiteUrl();
  const title = t("title");
  const description = t("description");
  const canonicalPath = `/${locale}/3d`;
  const previewUrl = `${siteUrl}/images/preview/cozy-2027-${locale}.jpg`;
  const previewAlt = locale === "vi"
    ? "Góc máy của Ikkun trong phòng 3D với đèn lồng và pháo hoa đón năm mới 2027"
    : "Ikkun’s 3D workspace with lanterns and fireworks for New Year 2027";

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: title,
      template: "%s | Ikkun - workspace",
    },
    description,
    keywords: [
      "Ikkun workspace",
      "ikkun-workspace",
      "Nguyen Huu Minh Quan",
      "Nguyễn Hữu Minh Quân",
      "Minh Quan Portfolio",
      "Ikkun",
      "IKKUN.OS",
      "IKKUN.EXE",
      "3D Portfolio",
      "Interactive 3D Workspace",
      "Full-Stack Developer",
      "Game Developer",
      "Three.js Portfolio",
      "Next.js",
      "HCMUE",
    ],
    authors: [{ name: CONTACT_INFO.name, url: CONTACT_INFO.github }],
    creator: CONTACT_INFO.name,
    alternates: {
      canonical: canonicalPath,
      languages: {
        en: "/en/3d",
        vi: "/vi/3d",
        "x-default": "/en/3d",
      },
    },
    openGraph: {
      type: "website",
      locale: locale === "vi" ? "vi_VN" : "en_US",
      alternateLocale: locale === "vi" ? ["en_US"] : ["vi_VN"],
      url: `${siteUrl}${canonicalPath}`,
      siteName: "Ikkun - workspace",
      title,
      description,
      images: [
        {
          url: previewUrl,
          secureUrl: previewUrl,
          width: 1200,
          height: 630,
          type: "image/jpeg",
          alt: previewAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: previewUrl, alt: previewAlt }],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    icons: {
      icon: [
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon.svg", type: "image/svg+xml" },
      ],
      shortcut: "/favicon.ico",
      apple: "/icon-192.png",
    },
    verification: {
      google:
        process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
        "lWuKQDsAEsPxuPpzaY6yP19KdHrIIHNLmHZF4gwuESc",
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        name: CONTACT_INFO.name,
        alternateName: "Ikkun",
        url: `${siteUrl}/${locale}/3d`,
        image: `${siteUrl}/images/character/avatar.jpg`,
        jobTitle: "Full-Stack & Game Developer",
        alumniOf: {
          "@type": "CollegeOrUniversity",
          name: "Ho Chi Minh City University of Education (HCMUE)",
        },
        sameAs: [CONTACT_INFO.github, CONTACT_INFO.facebook].filter(Boolean),
      },
      {
        "@type": "WebSite",
        name: "Ikkun - workspace",
        alternateName: ["Ikkun", "Ikkun Workspace"],
        url: `${siteUrl}/`,
        inLanguage: locale === "vi" ? "vi-VN" : "en-US",
      },
    ],
  };

  return (
    <html
      lang={locale}
      data-theme="dark"
      data-style="normal"
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable} ${pressStart2P.variable}`}
    >
      <body className="min-h-screen bg-void text-text antialiased selection:bg-resonance/40 selection:text-light">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
