import { Plus_Jakarta_Sans as MainFont } from "next/font/google";
import { PropsWithChildren } from "react";

import localFont from "next/font/local";
import { rootMetadata, rootViewport } from "./src/lib/seo/metadata/rootMetadata";
import { siteGraph } from "./src/lib/seo/ldjson/graph";
import JsonLd from "./src/lib/seo/ldjson/JsonLd";
import Layout from "./src/components/layout/Layout";

import "./globals.css";
import SmoothScroll from "./src/components/misc/smoothScroll/SmoothScroll";
import { DEFAULT_THEME, THEME_SCRIPT } from "./src/lib/theme";

const headingSans = localFont({
  variable: "--font-heading-sans",
  src: "./fonts/Kamino-VF.ttf",
});

const mainSans = MainFont({
  variable: "--font-main-sans",
  subsets: ["latin"],
});

export const viewport = rootViewport;

export const metadata = rootMetadata;

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html
      data-theme={DEFAULT_THEME}
      lang="en"
      className={`${mainSans.variable} ${headingSans.variable} h-full antialiased`}
      // THEME_SCRIPT may change `data-theme` before hydration; keep what it set.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <SmoothScroll />
        <Layout>{children}</Layout>
        <JsonLd data={siteGraph} />
      </body>
    </html>
  );
}
