"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect } from "react";
import { formatPct } from "@/lib/format";

/** A percentage that rolls up from 0 to its value, like a slot machine settling. */
export default function CountUp({ value, digits = 0, delay = 0.3 }: { value: number; digits?: number; delay?: number }) {
  const reduce = useReducedMotion();
  const current = useMotionValue(reduce ? value : 0);
  const text = useTransform(current, (v) => formatPct(v, digits));

  useEffect(() => {
    const controls = animate(current, value, reduce ? { duration: 0 } : { duration: 1.3, delay, ease: [0.22, 1, 0.36, 1] });
    return () => controls.stop();
  }, [current, value, delay, reduce]);

  return <motion.span>{text}</motion.span>;
}
