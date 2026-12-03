// Respostas de fixture de `/v1/painel/tons` e `/v1/painel/ancoras` (issue #29): uma Loja com dados,
// com células de amostra pequena, e uma Loja que ainda não tem nada.
import type { RespostaAncorasDoPainel, RespostaTonsDoPainel } from "@tone/contracts";

const periodo = { de: "2026-11-03T15:00:00.000Z", ate: "2026-12-03T15:00:00.000Z" };

export const TONS_COM_DADOS: RespostaTonsDoPainel = {
  periodo,
  clientes: 1240,
  fracao_sem_tom: 0.062,
  linhas: [
    {
      id: "0b5e8f62-8a43-4f7b-9d0e-3c1a2b4d5e61",
      nome: "Cover Up",
      clientes: null,
      fracao_sem_tom: null,
      tons: [{ id: "1c6f9a73-9b54-4a8c-8e1f-4d2b3c5e6f72", codigo: "05", nome: null, hex: null, clientes: null }],
    },
    {
      id: "2d7a0b84-ac65-4b9d-9f20-5e3c4d6f7a83",
      nome: "Fit Matte",
      clientes: 1180,
      fracao_sem_tom: 0.058,
      tons: [
        {
          id: "3e8b1c95-bd76-4cae-8031-6f4d5e7a8b94",
          codigo: "230",
          nome: "Natural Buff",
          hex: "#d9a87f",
          clientes: 412,
        },
        { id: "4f9c2da6-ce87-4dbf-9142-7a5e6f8b9ca5", codigo: "128", nome: "Warm Nude", hex: "#e5bc98", clientes: 305 },
        { id: "50ad3eb7-df98-4ec0-a253-8b6f7a9cadb6", codigo: "355", nome: null, hex: "#8a5a3c", clientes: null },
      ],
    },
  ],
  rupturas: [
    {
      id: "3e8b1c95-bd76-4cae-8031-6f4d5e7a8b94",
      codigo: "230",
      nome: "Natural Buff",
      hex: "#d9a87f",
      linha: "Fit Matte",
      clientes: 64,
      em_estoque_agora: false,
    },
    {
      id: "50ad3eb7-df98-4ec0-a253-8b6f7a9cadb6",
      codigo: "355",
      nome: null,
      hex: "#8a5a3c",
      linha: "Fit Matte",
      clientes: null,
      em_estoque_agora: true,
    },
  ],
};

export const ANCORAS_COM_DADOS: RespostaAncorasDoPainel = {
  periodo,
  clientes: 830,
  marcas: [
    { nome: "Maybelline", clientes: 310 },
    { nome: "Ruby Rose", clientes: null },
  ],
  linhas: [
    { marca: "Maybelline", nome: "Fit Me Matte", clientes: 250 },
    { marca: "Ruby Rose", nome: "HD", clientes: null },
  ],
};

export const TONS_VAZIO: RespostaTonsDoPainel = {
  periodo,
  clientes: null,
  fracao_sem_tom: null,
  linhas: [],
  rupturas: [],
};

export const ANCORAS_VAZIO: RespostaAncorasDoPainel = { periodo, clientes: null, marcas: [], linhas: [] };
