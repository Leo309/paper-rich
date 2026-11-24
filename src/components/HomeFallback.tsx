"use client";

import Hero from "./Hero";
import InvestmentForm from "./InvestmentForm";

// What the static HTML shows before JavaScript reads the URL: the real headline and an
// empty form, laid out exactly like the live page. Search engines and slow phones see the
// actual content instead of a skeleton, and hydration swaps it in place without a jump.
export default function HomeFallback() {
  return (
    <>
      <Hero />
      <InvestmentForm initial={{}} onSubmit={() => {}} />
    </>
  );
}
