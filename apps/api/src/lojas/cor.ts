// O que é um Tom "com Cor de referência": a única definição, usada pelo runtime (busca de Âncora) e
// pela ferramenta do Admin tone (ligar Linha, contagens do catálogo). A Curadoria de cor (#32) muda
// a regra aqui, e não em cada consulta.
import type { Sql, Transacao } from "../banco.ts";

/** Condição SQL: o Tom de apelido `tom` (padrão `t`) tem Cor de referência. */
export const tomComCor = (q: Sql | Transacao, tom = "t") => q`${q(tom)}.lab_l is not null`;
