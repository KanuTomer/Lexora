import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import Button from "./Button.jsx";
import Modal from "./Modal.jsx";
import { cx } from "./cx.js";

const FeedbackContext = createContext(null);

// Toasts for outcomes and a promise-based confirm() that replaces window.confirm.
export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback(
    (message, { tone = "success", duration = 4000 } = {}) => {
      nextId.current += 1;
      const id = nextId.current;
      setToasts((current) => [...current.slice(-2), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setDialog({ ...options, resolve });
      }),
    [],
  );

  function closeDialog(result) {
    dialog?.resolve(result);
    setDialog(null);
  }

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end" aria-live="polite">
        {toasts.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto flex w-full max-w-sm animate-toast-in items-start gap-3 rounded-xl border border-line bg-canvas p-3 text-sm shadow-pop"
            role={item.tone === "error" ? "alert" : "status"}
          >
            {item.tone === "error" ? (
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            )}
            <p className="flex-1 text-ink">{item.message}</p>
            <button className="text-muted hover:text-ink" type="button" aria-label="Dismiss" onClick={() => dismiss(item.id)}>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      <Modal
        open={Boolean(dialog)}
        onClose={() => closeDialog(false)}
        title={dialog?.title ?? "Are you sure?"}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => closeDialog(false)}>
              Cancel
            </Button>
            <Button variant={dialog?.tone === "danger" ? "danger" : "primary"} onClick={() => closeDialog(true)}>
              {dialog?.confirmLabel ?? "Confirm"}
            </Button>
          </>
        }
      >
        <p className={cx("text-sm text-muted")}>{dialog?.message}</p>
      </Modal>
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const context = useContext(FeedbackContext);
  if (!context) {
    throw new Error("useFeedback must be used inside FeedbackProvider");
  }
  return context;
}
