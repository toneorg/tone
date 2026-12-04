// Um campo de formulário: rótulo visível, o controle e a ajuda embaixo. Com `ajuda`, o Campo põe no
// controle (o filho, que leva o mesmo `id`) o `aria-describedby` dela, para nenhum formulário
// esquecer a ligação; um `aria-describedby` escrito no filho vence. Usado em todos os formulários.
import { Slot } from "radix-ui";
import type { ReactNode } from "react";
import { Label } from "@/componentes/ui/label.tsx";
import { cn } from "@/lib/utils.ts";

export const idDaAjuda = (id: string) => `${id}-ajuda`;

export function Campo({
  id,
  rotulo,
  ajuda,
  children,
  className,
}: {
  id: string;
  rotulo: ReactNode;
  ajuda?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id}>{rotulo}</Label>
      <Slot.Root aria-describedby={ajuda ? idDaAjuda(id) : undefined}>{children}</Slot.Root>
      {ajuda && (
        <p id={idDaAjuda(id)} className="text-xs text-pretty text-muted-foreground">
          {ajuda}
        </p>
      )}
    </div>
  );
}

/** Um grupo de campos com título, separado do anterior por uma régua. */
export function GrupoDeCampos({
  titulo,
  descricao,
  children,
  className,
}: {
  titulo: string;
  descricao?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 border-t pt-6 first:border-t-0 first:pt-0", className)}>
      <fieldset className="min-w-0">
        <legend className="text-sm font-semibold">{titulo}</legend>
        {descricao && <p className="mt-1 text-sm text-muted-foreground">{descricao}</p>}
        <div className="mt-5 flex flex-col gap-5">{children}</div>
      </fieldset>
    </div>
  );
}
