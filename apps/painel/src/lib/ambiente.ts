// Variáveis do painel (apps/painel/.env.example). Lidas na hora do uso, para o build não exigir
// todas; falta de uma vira erro claro no log da Vercel, sem mostrar valores.
import { z } from "zod";

const Publico = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_CHAVE_PUBLICA: z.string().min(20),
});

const Servidor = z.object({ URL_API: z.url() });

function ler<T extends z.ZodType>(esquema: T, valores: Record<string, string | undefined>): z.infer<T> {
  const r = esquema.safeParse(valores);
  if (!r.success) {
    const nomes = r.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`painel: variáveis de ambiente ausentes ou inválidas: ${nomes}`);
  }
  return r.data;
}

/** URL e chave publicável do Supabase (Auth). As `NEXT_PUBLIC_*` precisam ser lidas por nome. */
export function ambienteSupabase() {
  const e = ler(Publico, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_CHAVE_PUBLICA: process.env.NEXT_PUBLIC_SUPABASE_CHAVE_PUBLICA,
  });
  return { url: e.NEXT_PUBLIC_SUPABASE_URL, chave: e.NEXT_PUBLIC_SUPABASE_CHAVE_PUBLICA };
}

/** Base da API da tone; só o servidor do painel chama a API. */
export function urlApi(): string {
  return ler(Servidor, { URL_API: process.env.URL_API }).URL_API;
}
