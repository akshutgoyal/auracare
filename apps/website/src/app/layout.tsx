import type { Metadata } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/manrope";
import "@auracare/ui/styles.css";
import "./globals.css";

import { Providers } from "@/app/providers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: {
    default: "AuraCare — You deserve to be heard",
    template: "%s · AuraCare",
  },
  description:
    "AuraCare is a peer-support and wellbeing platform for young people. Find your space, share your thoughts, and grow with people who understand.",
  metadataBase: new URL("https://auracare.app"),
  openGraph: {
    title: "AuraCare — You deserve to be heard",
    description:
      "Peer support, private reflection and specialist guidance. One caring space, built for how you really feel.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <Providers>
          <div className="relative flex min-h-dvh flex-col overflow-x-clip">
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </div>
        </Providers>
      </body>
    </html>
  );
}
