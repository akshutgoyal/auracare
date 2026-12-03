import type { Metadata } from "next";
import "@auracare/ui/styles";
import "./globals.css";
import { Providers } from "./providers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: {
    default: "AuraCare — You deserve to be heard",
    template: "%s · AuraCare",
  },
  description:
    "AuraCare is a peer-support and wellbeing platform with moderated communities, private reflection tools and qualified specialist access. You deserve to be heard.",
  metadataBase: new URL("https://auracare.app"),
  openGraph: {
    title: "AuraCare — You deserve to be heard",
    description:
      "Find your space, share your thoughts, and grow alongside people who understand.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-white">
        <Providers>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-plum focus:px-4 focus:py-2 focus:text-white"
          >
            Skip to content
          </a>
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
