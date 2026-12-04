// `cn` dos componentes do shadcn/ui: junta classes e resolve conflitos do Tailwind.
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
