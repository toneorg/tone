import { SearchX } from "lucide-react";
import Link from "next/link";
import { Vazio } from "@/componentes/blocos.tsx";
import { Button } from "@/componentes/ui/button.tsx";

export default function NaoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-6">
      <h1 className="font-display text-3xl leading-tight font-medium">Página não encontrada</h1>
      <Vazio
        icone={SearchX}
        titulo="Ela não existe ou sua conta não tem acesso a esta Loja"
        acao={
          <Button asChild>
            <Link href="/">Voltar para o painel</Link>
          </Button>
        }
      >
        Confira o endereço ou escolha uma Loja na lista.
      </Vazio>
    </main>
  );
}
