import Link from "next/link";

export default function NaoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <h1 className="font-display text-3xl">Página não encontrada</h1>
      <p className="text-small text-graphite">Ela não existe ou sua conta não tem acesso a esta Loja.</p>
      <Link href="/" className="text-ui text-accent-text underline underline-offset-4">
        Voltar para o painel
      </Link>
    </main>
  );
}
