import type { Metadata } from "next";
import "@auracare/ui/styles";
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
      <body className="min-h-screen bg-[#F7F5FB]">
        <Providers>
          <AdminShell>{children}</AdminShell>
        </Providers>
      </body>
    </html>
  );
}
