// Entrada do Widget. Fora de um iframe (desenvolvimento, demo) roda sozinho, com o tema padrão e sem
// carrinho; dentro do iframe da Loja, fala com o loader pela ponte.
import { render } from "preact";
import { criarApi } from "./api.ts";
import { App } from "./app.tsx";
import { lerParametros } from "./parametros.ts";
import { criarPonte } from "./ponte.ts";
import { Falha } from "./telas/Estados.tsx";
import "./estilos.css";

const API = import.meta.env.VITE_TONE_API || "https://tone-api.fly.dev";

const raiz = document.getElementById("app");
if (raiz) {
  const ponte = criarPonte(window, window.parent !== window);
  const parametros = lerParametros(location.search);
  const fechar = () => ponte.avisar({ tipo: "fechar" });
  render(
    parametros ? (
      <App parametros={parametros} api={criarApi(API, parametros)} ponte={ponte} />
    ) : (
      <Falha mensagem="Esta base ainda não está disponível na tone." aoFechar={fechar} />
    ),
    raiz,
  );
}
