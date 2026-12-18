// A quiet Copy button. It says Copied for a moment, or how to copy by hand when the browser refuses.
import { useEffect, useRef, useState } from "react";

export function CopyButton({ text, label, className = "btn-quiet copy" }: { text: string; label: string; className?: string }) {
  const [status, setStatus] = useState<"Copied" | "Failed" | null>(null);
  const attempt = useRef(0);
  useEffect(() => {
    setStatus(null);
    return () => { attempt.current++; };
  }, [text]);
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(null), status === "Copied" ? 2000 : 5000);
    return () => clearTimeout(timer);
  }, [status]);
  const copy = async () => {
    const id = ++attempt.current;
    setStatus(null);
    try {
      await navigator.clipboard.writeText(text);
      if (id === attempt.current) setStatus("Copied");
    } catch {
      if (id === attempt.current) setStatus("Failed");
    }
  };
  const message = status === "Failed" ? "Copy failed. Select the text and copy it manually." : status;
  return (
    <>
      <button type="button" className={className} onClick={copy} aria-label={label} title={message ?? label}>{status ?? "Copy"}</button>
      <span className="sr" role="status">{message}</span>
    </>
  );
}
