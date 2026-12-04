"use client";

// Erro no próprio layout raiz: substitui o <html> inteiro, então não usa os componentes do painel.
import { useCodigoDoErro } from "./error.tsx";

export default function ErroGlobal({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const codigo = useCodigoDoErro(error);
  return (
    <html lang="pt-BR">
      <body
        style={{ fontFamily: "system-ui, sans-serif", maxWidth: "32rem", margin: "20vh auto", padding: "0 1.5rem" }}
      >
        <h1>Não deu para carregar o painel</h1>
        <p>
          Seus dados estão guardados e o time tone já foi avisado. Tente de novo em instantes
          {codigo ? `; se continuar, passe ao time tone o código ${codigo}` : ""}.
        </p>
        <button type="button" onClick={reset}>
          Tentar de novo
        </button>
      </body>
    </html>
  );
}
