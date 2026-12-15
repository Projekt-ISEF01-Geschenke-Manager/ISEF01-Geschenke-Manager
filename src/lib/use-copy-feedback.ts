"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const COPY_FEEDBACK_MS = 2000;

// Einheitlicher, kurzzeitiger Erfolgszustand für alle Kopierbuttons.
// Jeder erfolgreiche Klick startet die Frist neu; veraltete Clipboard-
// Antworten und Timer dürfen einen neueren Klick nicht überschreiben.
export function useCopyFeedback() {
  const [copied, setCopied] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempt = useRef(0);

  const clearTimer = useCallback(() => {
    if (timeout.current !== null) {
      clearTimeout(timeout.current);
      timeout.current = null;
    }
  }, []);

  useEffect(() => () => {
    attempt.current += 1;
    clearTimer();
  }, [clearTimer]);

  const reset = useCallback(() => {
    attempt.current += 1;
    clearTimer();
    setCopied(false);
  }, [clearTimer]);

  async function copy(url: string) {
    const current = ++attempt.current;
    try {
      await navigator.clipboard.writeText(url);
      if (current !== attempt.current) return;
      clearTimer();
      setCopied(true);
      timeout.current = setTimeout(() => {
        timeout.current = null;
        setCopied(false);
      }, COPY_FEEDBACK_MS);
    } catch {
      if (current !== attempt.current) return;
      clearTimer();
      setCopied(false);
    }
  }

  return { copied, copy, reset };
}
