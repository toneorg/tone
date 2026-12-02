// Limite de requisições (RNF-10). Adaptado de toneorg/widget@542cd9e:server/security/ratelimit.ts:
// mesma janela fixa em memória, agora com faxina das janelas vencidas para o mapa não crescer sem
// fim. Vale por máquina e zera ao reiniciar; com uma máquina no Fly é o limite real.

export class LimiteDeRequisicoes {
  private janelas = new Map<string, { inicio: number; contagem: number }>();

  constructor(
    private readonly limite: number,
    private readonly janelaMs: number,
    private readonly agora: () => number = Date.now,
    private readonly maxChaves = 10_000,
  ) {}

  /** Conta uma requisição de `chave`. Devolve `false` quando ela passou do limite na janela. */
  contar(chave: string): boolean {
    const t = this.agora();
    const j = this.janelas.get(chave);
    if (!j || t - j.inicio >= this.janelaMs) {
      if (!j && this.janelas.size >= this.maxChaves) this.faxina(t);
      this.janelas.set(chave, { inicio: t, contagem: 1 });
      return this.limite >= 1;
    }
    j.contagem++;
    return j.contagem <= this.limite;
  }

  /** Segundos até a janela de `chave` acabar (para o cabeçalho Retry-After). */
  segundosAteLiberar(chave: string): number {
    const j = this.janelas.get(chave);
    if (!j) return 0;
    return Math.max(1, Math.ceil((j.inicio + this.janelaMs - this.agora()) / 1000));
  }

  get chaves(): number {
    return this.janelas.size;
  }

  private faxina(t: number): void {
    for (const [chave, j] of this.janelas) if (t - j.inicio >= this.janelaMs) this.janelas.delete(chave);
    // Ainda cheio (ataque com muitas chaves na mesma janela): esquece as mais antigas.
    for (const chave of this.janelas.keys()) {
      if (this.janelas.size < this.maxChaves) break;
      this.janelas.delete(chave);
    }
  }
}
