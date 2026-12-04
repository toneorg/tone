// Entrada do Widget. Fora de um iframe (desenvolvimento, demo) roda sozinho, com o tema padrão e sem
// carrinho; dentro do iframe da Loja, fala com o loader pela ponte.
import { render } from "preact";
import { criarApi } from "./api.ts";
import { App } from "./app.tsx";
import { INDISPONIVEL } from "./erros.ts";
import { lerConfigDaPagina, relatarErrosDaJanela } from "./pagina.ts";
import { lerParametros } from "./parametros.ts";
import { criarPonte } from "./ponte.ts";
import { Falha } from "./telas/Estados.tsx";
import "./estilos.css";

// A API que serve o Widget diz a URL dela na página; `VITE_TONE_API` vale fora dela (vite dev/preview).
const pagina = lerConfigDaPagina(document, import.meta.env.VITE_TONE_API || "https://tone-api.fly.dev");
const API = pagina.api;

const raiz = document.getElementById("app");
if (raiz) {
  const ponte = criarPonte(window, window.parent !== window);
  const parametros = lerParametros(location.search);
  relatarErrosDaJanela(window, pagina, parametros?.loja);
  render(
    parametros ? (
      <App parametros={parametros} api={criarApi(API, parametros)} ponte={ponte} urlApi={API} />
    ) : (
      <Falha mensagem={INDISPONIVEL} aoFechar={() => ponte.avisar({ tipo: "fechar" })} />
    ),
    raiz,
  );
}
