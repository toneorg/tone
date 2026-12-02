// Retenção do Perfil (RF-402, G26): uma vez por dia, apaga os Perfis sem uso há 180 dias. Com uma
// máquina no Fly, um timer no processo basta; a leitura do Perfil já ignora os vencidos no meio-tempo.
import type { Log } from "../log.ts";
import type { DadosRuntime } from "./dados.ts";

const UM_DIA_MS = 24 * 60 * 60 * 1000;
/** A primeira passada espera a API subir e o deploy assentar. */
const PRIMEIRA_PASSADA_MS = 60 * 1000;

type Dados = Pick<DadosRuntime, "apagarPerfisVencidos">;

/** Uma passada da retenção. Não lança: falha vai para o log e a próxima passada tenta de novo. */
export async function passarRetencao(dados: Dados, log: Log): Promise<void> {
  try {
    const apagados = await dados.apagarPerfisVencidos();
    log.info("retencao_perfis", { apagados });
  } catch (e) {
    log.erro("retencao_perfis_falhou", { codigo: (e as { code?: unknown }).code?.toString() });
  }
}

export function agendarRetencao(dados: Dados, log: Log) {
  let diario: NodeJS.Timeout | undefined;
  const primeira = setTimeout(() => {
    void passarRetencao(dados, log);
    diario = setInterval(() => void passarRetencao(dados, log), UM_DIA_MS).unref();
  }, PRIMEIRA_PASSADA_MS).unref();
  return {
    parar() {
      clearTimeout(primeira);
      clearInterval(diario);
    },
  };
}
