"use client";

import type { TomDaCuradoria } from "@tone/contracts";
import { Button } from "@/componentes/ui/button.tsx";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/componentes/ui/sheet.tsx";
import { EditorDoTom } from "./editor-do-tom.tsx";

/** "Editar" de cada Tom: o editor abre num painel lateral, com a tabela da Linha ainda à vista. */
export function EditarTom({ linha, tom, titulo }: { linha: string; tom: TomDaCuradoria; titulo: string }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Editar o Tom ${titulo}`}>
          Editar
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader className="border-b">
          <SheetTitle>Tom {titulo}</SheetTitle>
          <SheetDescription>O que você salva vale já na próxima Recomendação.</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <EditorDoTom linha={linha} tom={tom} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
