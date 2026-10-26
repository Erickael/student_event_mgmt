import { useEffect, useState } from "react";

interface ToastMessage {
  id: number;
  message: string;
  tone: "warning" | "error";
}

export default function ApiToastHost() {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    const handleToast = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      const detail = event.detail as {
        message?: unknown;
        tone?: unknown;
      };
      if (typeof detail.message !== "string") return;
      setToast({
        id: Date.now(),
        message: detail.message,
        tone: detail.tone === "warning" ? "warning" : "error",
      });
    };
    window.addEventListener("portal:toast", handleToast);
    return () => window.removeEventListener("portal:toast", handleToast);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  if (!toast) return null;
  return (
    <div
      role="alert"
      className={`fixed inset-x-4 top-4 z-50 mx-auto max-w-lg rounded-xl p-4 text-sm font-medium shadow-lg ${
        toast.tone === "warning"
          ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200"
          : "bg-destructive text-white"
      }`}
    >
      {toast.message}
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => setToast(null)}
        className="absolute right-2 top-1 inline-flex size-11 items-center justify-center rounded-full hover:bg-black/5"
      >
        ×
      </button>
    </div>
  );
}
