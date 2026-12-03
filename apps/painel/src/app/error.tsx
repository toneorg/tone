"use client";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <h1 className="font-display text-3xl">Não deu para carregar</h1>
      <p className="text-small text-graphite">
        O painel não conseguiu falar com a tone agora. Tente de novo em instantes.
      </p>
      <button
        type="button"
        onClick={reset}
        className="min-h-11 self-start rounded-input bg-ink px-5 text-ui text-on-ink hover:bg-ink-pressed"
      >
        Tentar de novo
      </button>
    </main>
  );
}
