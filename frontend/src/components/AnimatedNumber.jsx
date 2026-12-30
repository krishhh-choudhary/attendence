import { useEffect } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";

export default function AnimatedNumber({ value, suffix = "", prefix = "" }) {
  const numericTarget = Number.isFinite(Number(value)) ? Number(value) : 0;
  const motionValue = useMotionValue(0);
  const formatted = useTransform(motionValue, (latest) => `${prefix}${Math.round(latest)}${suffix}`);

  useEffect(() => {
    const controls = animate(motionValue, numericTarget, {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [motionValue, numericTarget]);

  return <motion.span>{formatted}</motion.span>;
}
