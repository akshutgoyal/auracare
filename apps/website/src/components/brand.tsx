import Link from "next/link";
import { AuraLockup, AuraMark, cn } from "@auracare/ui";

/**
 * Re-exports the shared brand mark so website components have one import site.
 * The mark itself lives in `@auracare/ui` and is shared with the admin panel.
 */
export { AuraMark };

export function BrandLockup({
  className,
  size = 36,
  inverted = false,
  tagline = false,
}: {
  className?: string;
  size?: number;
  inverted?: boolean;
  tagline?: boolean;
}) {
  return (
    <Link href="/" className={cn("group inline-flex", className)} aria-label="AuraCare home">
      <AuraLockup size={size} inverted={inverted} tagline={tagline} />
    </Link>
  );
}
