import type { Metadata } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/manrope";
import "@auracare/ui/styles.css";
import "./globals.css";
import { Providers } from "./providers";
import { AdminShell } from "@/components/admin-shell";

export const metadata: Metadata = {
  title: "AuraCare Admin",
  description: "Administration and moderation for the AuraCare platform.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <Providers>
          <AdminShell>{children}</AdminShell>
        </Providers>
      </body>
    </html>
  );
}
