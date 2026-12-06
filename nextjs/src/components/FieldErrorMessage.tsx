"use client";

import { AlertCircleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, motion } from "framer-motion";
import { UNSLOP_EASE } from "@/lib/motion";

interface FieldErrorMessageProps {
  id?: string;
  error?: string | null;
  className?: string;
  role?: "alert" | "status";
}

export default function FieldErrorMessage({
  id,
  error,
  className = "",
  role,
}: FieldErrorMessageProps) {
  return (
    <AnimatePresence initial={false}>
      {error ? (
        <motion.div
          key="field-error"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.24, ease: UNSLOP_EASE }}
          className="overflow-hidden"
        >
          <motion.p
            id={id}
            role={role}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -2 }}
            transition={{ duration: 0.2, ease: UNSLOP_EASE }}
            className={`mt-1 flex items-start gap-1.5 text-xs leading-snug text-error ${className}`.trim()}
          >
            <span className="mt-0.5 inline-flex shrink-0" aria-hidden="true">
              <HugeiconsIcon
                icon={AlertCircleIcon}
                size={14}
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </span>
            <span>{error}</span>
          </motion.p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
