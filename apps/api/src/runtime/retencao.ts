// Retenção do Perfil (RF-402, G26): uma vez por dia, apaga os Perfis sem uso há 180 dias e as
// Solicitações de dados vencidas (issue #23). Com uma máquina no Fly, um timer no processo basta; a
// leitura do Perfil já ignora os vencidos no meio-tempo.
import type { Log } from "../log.ts";
import { agendarDiario } from "./agenda.ts";
import type { DadosRuntime } from "./dados.ts";

/** A primeira passada espera a API subir e o deploy assentar. */
const PRIMEIRA_PASSADA_MS = 60 * 1000;

type Dados = Pick<DadosRuntime, "apagarPerfisVencidos" | "apagarSolicitacoesVencidas">;

/** Uma limpeza da retenção. Não lança: falha vai para o log e a próxima passada tenta de novo. */
async function limpar(log: Log, evento: string, apagar: () => Promise<number>): Promise<void> {
  try {
    log.info(evento, { apagados: await apagar() });
  } catch (e) {
    log.erro(`${evento}_falhou`, { codigo: (e as { code?: unknown }).code?.toString() });
  }
}

/** Uma passada da retenção: cada limpeza independe da outra. */
export async function passarRetencao(dados: Dados, log: Log): Promise<void> {
  await limpar(log, "retencao_perfis", () => dados.apagarPerfisVencidos());
  await limpar(log, "retencao_solicitacoes", () => dados.apagarSolicitacoesVencidas());
}

export function agendarRetencao(dados: Dados, log: Log) {
  return agendarDiario(() => passarRetencao(dados, log), PRIMEIRA_PASSADA_MS);
}
