// `GET /health`: o check do Fly (fly.toml). 503 quando o banco não responde em 2 s.
import type { RespostaSaude } from "@tone/contracts";
import { Hono } from "hono";
import type { AmbienteApi } from "../tipos.ts";

export function rotasSaude(deps: { bancoResponde: () => Promise<boolean>; versao: string }) {
  return new Hono<AmbienteApi>().get("/health", async (c) => {
    const ok = await deps.bancoResponde();
    const corpo: RespostaSaude = { status: ok ? "ok" : "indisponivel", versao: deps.versao };
    c.header("Cache-Control", "no-store");
    return c.json(corpo, ok ? 200 : 503);
  });
}
