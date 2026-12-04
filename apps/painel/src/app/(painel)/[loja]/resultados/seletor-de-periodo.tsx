"use client";

import { MAX_DIAS_RESULTADOS, somarDias } from "@tone/contracts";
import { ptBR } from "date-fns/locale";
import { CalendarDays } from "lucide-react";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { DateRange } from "react-day-picker";
import { Button } from "@/componentes/ui/button.tsx";
import { Calendar } from "@/componentes/ui/calendar.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/componentes/ui/popover.tsx";
import { formatarData } from "./formatar.ts";

/** `AAAA-MM-DD` ⇄ Date ao meio-dia local (o calendário trabalha em datas locais; o meio-dia evita fuso). */
const paraData = (iso: string) => new Date(`${iso}T12:00:00`);
const paraIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const ATALHOS = [7, 30, 90] as const;

/**
 * O período de Resultados: atalhos e um calendário de intervalo. Muda a URL (`?de=&ate=`), e a
 * página busca de novo; a regra do período é a mesma da API (`resolverPeriodo`).
 */
export function SeletorDePeriodo({ de, ate, hoje }: { de: string; ate: string; hoje: string }) {
  const router = useRouter();
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  const [intervalo, setIntervalo] = useState<DateRange | undefined>({ from: paraData(de), to: paraData(ate) });
  const [carregando, iniciar] = useTransition();

  const aplicar = (novoDe: string, novoAte: string) => {
    setAberto(false);
    iniciar(() => router.push(`${caminho}?de=${novoDe}&ate=${novoAte}` as Route));
  };
  const deEscolhido = intervalo?.from ? paraIso(intervalo.from) : null;
  const ateEscolhido = intervalo?.to ? paraIso(intervalo.to) : deEscolhido;

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button variant="outline" aria-busy={carregando} className="justify-start font-normal tabular-nums">
          <CalendarDays aria-hidden="true" className="text-muted-foreground" />
          <span className="sr-only">Período:</span>
          {formatarData(de)} – {formatarData(ate)}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <div className="flex flex-col sm:flex-row">
          <div className="flex flex-row gap-1 border-b p-2 sm:flex-col sm:border-e sm:border-b-0">
            {ATALHOS.map((dias) => (
              <Button
                key={dias}
                variant="ghost"
                size="sm"
                className="justify-start"
                onClick={() => aplicar(somarDias(hoje, 1 - dias), hoje)}
              >
                Últimos {dias} dias
              </Button>
            ))}
          </div>
          <div className="flex flex-col">
            <Calendar
              mode="range"
              locale={ptBR}
              numberOfMonths={1}
              defaultMonth={intervalo?.from}
              selected={intervalo}
              onSelect={setIntervalo}
              disabled={{ after: paraData(hoje) }}
              max={MAX_DIAS_RESULTADOS}
            />
            <div className="flex items-center justify-end gap-2 border-t p-2">
              <Button variant="ghost" size="sm" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
              <Button
                size="sm"
                disabled={!deEscolhido || !ateEscolhido}
                onClick={() => deEscolhido && ateEscolhido && aplicar(deEscolhido, ateEscolhido)}
              >
                Ver este período
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
