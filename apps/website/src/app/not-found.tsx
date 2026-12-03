import Link from "next/link";
import { Button } from "@auracare/ui";

export default function NotFound() {
  return (
    <div className=" flex min-h-[70vh] items-center justify-center px-5 py-20">
      <div className="max-w-md text-center">
        <p className="aura-eyebrow">Not found</p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-foreground">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">
          The link may be old, or the page may have moved. Everything else is still here.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/">
            <Button>Back home</Button>
          </Link>
          <Link href="/explore">
            <Button variant="secondary">Explore AuraCare</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
