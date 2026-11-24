"use client";

import { motion } from "motion/react";
import { en } from "@/copy/en";

export type Guess = "yes" | "no" | null;

// Asking people to commit to a guess first makes the reveal land harder.
export default function GuessStep({ rival, onGuess }: { rival: string; onGuess: (guess: Guess) => void }) {
  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.92, y: 24 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="glass rounded-[28px] p-6 text-center sm:p-8"
    >
      <p className="font-meme text-sm uppercase tracking-widest text-muted">{en.guess.kicker}</p>
      <h2 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{en.guess.question(rival)}</h2>
      <div className="mt-7 grid grid-cols-2 gap-3">
        <motion.button
          type="button"
          whileHover={{ y: -3 }}
          whileTap={{ y: 4, boxShadow: "0 1px 0 #064d24" }}
          onClick={() => onGuess("yes")}
          className="h-16 rounded-2xl bg-win text-lg font-bold text-white shadow-[0_5px_0_#064d24]"
        >
          {en.guess.yes}
        </motion.button>
        <motion.button
          type="button"
          whileHover={{ y: -3 }}
          whileTap={{ y: 4, boxShadow: "0 1px 0 #6e0b1c" }}
          onClick={() => onGuess("no")}
          className="h-16 rounded-2xl bg-lose text-lg font-bold text-white shadow-[0_5px_0_#6e0b1c]"
        >
          {en.guess.no}
        </motion.button>
      </div>
      <button
        type="button"
        onClick={() => onGuess(null)}
        className="mt-4 min-h-11 text-sm font-semibold text-muted underline underline-offset-4"
      >
        {en.guess.skip}
      </button>
    </motion.section>
  );
}
