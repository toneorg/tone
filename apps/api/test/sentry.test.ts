import * as Sentry from "@sentry/node";
import { expect, it } from "vitest";
import { iniciarSentry } from "../src/sentry.ts";

it("não envia valores SQL, causas, variáveis ou metadados arbitrários ao Sentry", async () => {
  const sentry = iniciarSentry({ dsn: "https://public@example.invalid/1", ambiente: "test", versao: "abc123" });
  try {
    const privado = "identificador-privado-da-cliente";
    const erro = Object.assign(new Error(`check failed: ${privado}`, { cause: new Error(privado) }), {
      code: "23514",
      detail: privado,
      query: privado,
    });
    const evento: Sentry.ErrorEvent = {
      type: undefined,
      event_id: "00000000000000000000000000000001",
      level: "error",
      message: privado,
      request: { data: privado },
      user: { id: privado },
      extra: { detail: privado },
      contexts: { sql: { query: privado } },
      breadcrumbs: [{ message: privado }],
      tags: { privado },
      exception: {
        values: [
          {
            type: "PostgresError",
            value: erro.message,
            stacktrace: {
              frames: [
                {
                  filename: "/app/main.js",
                  lineno: 42,
                  colno: 8,
                  function: privado,
                  vars: { visitante: privado },
                  context_line: privado,
                },
              ],
            },
          },
          { type: "Error", value: privado },
        ],
      },
    };
    const antesDeEnviar = Sentry.getClient()?.getOptions().beforeSend;
    expect(antesDeEnviar).toBeDefined();
    const enviado = await antesDeEnviar?.(evento, { originalException: erro });
    expect(JSON.stringify(enviado)).not.toContain(privado);
    expect(enviado?.exception?.values?.[0]?.type).toBe("PostgresError");
    expect(enviado?.exception?.values?.[0]?.stacktrace?.frames?.[0]).toEqual({
      filename: "/app/main.js",
      lineno: 42,
      colno: 8,
    });
    expect(enviado?.tags?.sqlstate).toBe("23514");
  } finally {
    await sentry.fechar();
  }
});

it("leva a rota (padrão, sem ids) como tag e recusa o que não parece rota", async () => {
  const sentry = iniciarSentry({ dsn: "https://public@example.invalid/1", ambiente: "test", versao: "abc123" });
  try {
    const antesDeEnviar = Sentry.getClient()?.getOptions().beforeSend;
    const evento = (rota: string): Sentry.ErrorEvent => ({ type: undefined, tags: { rota } });
    expect((await antesDeEnviar?.(evento("/v1/painel/aparencia"), {}))?.tags?.rota).toBe("/v1/painel/aparencia");
    expect((await antesDeEnviar?.(evento("/x?email=a@b.c"), {}))?.tags?.rota).toBeUndefined();
  } finally {
    await sentry.fechar();
  }
});
