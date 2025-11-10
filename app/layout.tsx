import type React from "react";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/contexts/auth-context";
import { LoadingProvider } from "@/contexts/loading-context";
import { QueryProvider } from "@/contexts/query-provider";
import { Toaster } from "sonner";

// Optimize font loading with display swap and preload
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  preload: true,
  fallback: ["system-ui", "-apple-system", "sans-serif"],
});

export const metadata: Metadata = {
  title:
    "GameForSmart - Interactive Quiz Platform | Create & Play Educational Games",
  description:
    "Create engaging quizzes with AI, host multiplayer games, and enhance learning with GameForSmart. The ultimate educational quiz platform for teachers and students.",
  generator: "Next.js",
  manifest: "/manifest.json",
  keywords: [
    "quiz platform",
    "educational games",
    "multiplayer quiz",
    "AI quiz generator",
    "interactive learning",
    "kahoot alternative",
    "quiz maker",
    "online quiz",
    "educational technology",
    "classroom games",
    "quiz creation",
    "learning platform",
  ],
  authors: [
    { name: "GameForSmart Team", url: "https://gameforsmart.vercel.app" },
  ],
  creator: "GameForSmart",
  publisher: "GameForSmart",
  category: "Education",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/images/favicon.png", type: "image/png" },
      { url: "/images/favicon.ico", type: "image/x-icon" },
    ],
    shortcut: "/images/favicon.png",
    apple: [
      { url: "/icons/icon-152x152.png", sizes: "152x152", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    other: [
      {
        rel: "icon",
        url: "/icons/icon-32x32.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        rel: "icon",
        url: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        rel: "icon",
        url: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "GameForSmart",
  },
  openGraph: {
    title: "GameForSmart - Interactive Quiz Platform",
    description:
      "Create engaging quizzes with AI, host multiplayer games, and enhance learning with GameForSmart.",
    url: "https://gameforsmart.vercel.app",
    siteName: "GameForSmart",
    images: [
      {
        url: "/images/gameforsmartlogo.png",
        width: 512,
        height: 512,
        alt: "GameForSmart Logo",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "GameForSmart - Interactive Quiz Platform",
    description:
      "Create engaging quizzes with AI, host multiplayer games, and enhance learning.",
    images: ["/images/gameforsmartlogo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: "https://gameforsmart.vercel.app",
  },
  viewport: {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
  },
  other: {
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "default",
    "apple-mobile-web-app-title": "GameForSmart",
    "application-name": "GameForSmart",
    "msapplication-TileColor": "#3b82f6",
    "msapplication-config": "/browserconfig.xml",
    "theme-color": "#3b82f6",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" data-scroll-behavior="smooth">
      <head>
        {/* DNS prefetch for CDN - removed unused Google Fonts preconnects */}
        <link rel="dns-prefetch" href="https://cdn.jsdelivr.net" />

        {/* Preload critical font - reduces network chain latency */}
        <link
          rel="preload"
          href="/_next/static/media/e4af272ccee01ff0-s.p.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />

        {/* Preload critical images for LCP */}
        <link
          rel="preload"
          href="/images/gameforsmartlogo-small.webp"
          as="image"
          type="image/webp"
        />

        {/* Load flag icons CSS - simplified approach */}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/css/flag-icons.min.css"
        />

        {/* Global error handling script */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.addEventListener('error', function(event) {
                console.error('🔴 Global Error:', {
                  message: event.message,
                  filename: event.filename,
                  lineno: event.lineno,
                  colno: event.colno,
                  error: event.error
                });
              });
              
              window.addEventListener('unhandledrejection', function(event) {
                console.error('🔴 Unhandled Promise Rejection:', {
                  reason: event.reason,
                  promise: event.promise
                });
              });
            `,
          }}
        />
      </head>
      <body className={inter.className}>
        <QueryProvider>
          <LoadingProvider>
            <AuthProvider>
              {children}
              <Toaster
                position="top-right"
                expand={true}
                richColors={true}
                closeButton={false}
                toastOptions={{
                  style: {
                    background: "white",
                    border: "1px solid #e5e7eb",
                    boxShadow:
                      "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
                  },
                  className: "font-medium",
                }}
              />
            </AuthProvider>
          </LoadingProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
