// Tarefas diárias da API (retenção, reconciliação da Shopify). Com uma máquina no Fly, um timer no
// processo basta; os timers não seguram o processo vivo no encerramento.

const UM_DIA_MS = 24 * 60 * 60 * 1000;

/** Roda `passada` depois de `primeiraMs` (a API sobe e o deploy assenta) e então a cada 24 h. */
export function agendarDiario(passada: () => Promise<void>, primeiraMs: number) {
  let diario: NodeJS.Timeout | undefined;
  const primeira = setTimeout(() => {
    void passada();
    diario = setInterval(() => void passada(), UM_DIA_MS).unref();
  }, primeiraMs).unref();
  return {
    parar() {
      clearTimeout(primeira);
      clearInterval(diario);
    },
  };
}
