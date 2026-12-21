"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/components/providers";

export function Splash({ onDone }: { onDone: () => void }) {
  const { t } = useApp();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 3200);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence onExitComplete={onDone}>
      {visible && (
        <motion.div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-6"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, filter: "blur(8px)" }}
          transition={{ duration: 0.55, ease: "easeInOut" }}
        >
          <motion.div
            initial={{ scale: 0.86, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center text-center"
          >
            <motion.div
              className="mb-6 grid h-24 w-24 place-items-center rounded-[1.6rem] bg-primary text-3xl font-heading text-primary-foreground shadow-[0_20px_60px_color-mix(in_oklch,var(--primary)_35%,transparent)]"
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            >
              DW
            </motion.div>
            <h1 className="font-heading text-4xl tracking-tight sm:text-5xl">{t("appName")}</h1>
            <p className="mt-3 max-w-sm text-sm text-muted-foreground sm:text-base">{t("tagline")}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.5 }}
            className="mt-12 flex flex-col items-center gap-2 text-center"
          >
            <p className="text-sm font-medium">{t("developedBy")}</p>
            <a className="text-sm text-primary underline-offset-4 hover:underline" href="https://ividi.dev/" target="_blank" rel="noopener noreferrer">
              https://ividi.dev/
            </a>
            <a className="text-sm text-primary underline-offset-4 hover:underline" href="https://github.com/VidiPT89/" target="_blank" rel="noopener noreferrer">
              https://github.com/VidiPT89/
            </a>
          </motion.div>

          <button
            type="button"
            onClick={() => setVisible(false)}
            className="absolute bottom-8 text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            {t("splashSkip")}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
