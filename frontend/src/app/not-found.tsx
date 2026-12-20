import Link from "next/link";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="blueprint flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <Brand />
      <h1 className="font-wide text-h2 font-bold">Cette page n'existe pas</h1>
      <p className="max-w-md text-muted-foreground">Le lien est peut-être incomplet. Revenez au tableau de bord pour reprendre votre parcours.</p>
      <Button asChild>
        <Link href="/tableau-de-bord">Aller au tableau de bord</Link>
      </Button>
    </div>
  );
}
