import { en } from "@/copy/en";

export type Guess = "yes" | "no" | null;

// Asking people to commit to a guess first makes the reveal land harder.
export default function GuessStep({ rival, onGuess }: { rival: string; onGuess: (guess: Guess) => void }) {
  return (
    <section className="rounded-3xl border-[3px] border-ink bg-card p-6 text-center shadow-[6px_6px_0_var(--color-ink)]">
      <p className="font-meme text-sm uppercase tracking-widest text-muted">{en.guess.kicker}</p>
      <h2 className="mt-2 text-2xl font-extrabold leading-tight sm:text-3xl">{en.guess.question(rival)}</h2>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onGuess("yes")}
          className="h-14 rounded-2xl bg-win text-lg font-bold text-white shadow-[0_5px_0_#064d24] active:translate-y-1"
        >
          {en.guess.yes}
        </button>
        <button
          type="button"
          onClick={() => onGuess("no")}
          className="h-14 rounded-2xl bg-lose text-lg font-bold text-white shadow-[0_5px_0_#6e0b1c] active:translate-y-1"
        >
          {en.guess.no}
        </button>
      </div>
      <button
        type="button"
        onClick={() => onGuess(null)}
        className="mt-4 min-h-11 text-sm font-semibold text-muted underline underline-offset-4"
      >
        {en.guess.skip}
      </button>
    </section>
  );
}
