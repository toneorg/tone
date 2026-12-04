import { Skeleton } from "@/componentes/ui/skeleton.tsx";

/** Enquanto a página busca na API: a barra lateral fica, e o conteúdo mostra a forma que vem. */
export default function Carregando() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Carregando…</span>
      <div className="flex h-14 items-center gap-3 border-b px-4 md:px-6">
        <Skeleton className="size-7" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 pt-8 md:px-8">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <div className="grid grid-cols-2 gap-8 border-y py-5 sm:grid-cols-4">
          {["a", "b", "c", "d"].map((k) => (
            <div key={k} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-7 w-20" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3">
          {["a", "b", "c", "d", "e"].map((k) => (
            <Skeleton key={k} className="h-9 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
