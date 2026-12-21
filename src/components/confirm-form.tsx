"use client";

import { useRef, useState, useTransition } from "react";

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  pending = false,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  pending?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="confirm-layer" role="presentation">
      <div className="confirm-card" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title">{title}</h2>
        <p>{message}</p>
        <div className="confirm-actions">
          <button type="button" className="btn-ghost" onClick={onCancel} disabled={pending}>Cancel</button>
          <button type="button" className="btn-primary" onClick={onConfirm} disabled={pending}>
            {pending ? "Saving…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConfirmForm({
  action,
  title,
  message,
  confirmLabel = "Confirm",
  className,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const submitter = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function snapshot() {
    const form = formRef.current;
    if (!form) return null;
    const data = new FormData(form);
    const button = submitter.current;
    if (button?.name) data.set(button.name, button.value);
    return data;
  }

  return (
    <form
      ref={formRef}
      action={action}
      className={className}
      onSubmit={(event) => {
        if (pending) {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        submitter.current = event.nativeEvent instanceof SubmitEvent && event.nativeEvent.submitter instanceof HTMLButtonElement
          ? event.nativeEvent.submitter
          : null;
        setOpen(true);
      }}
    >
      {children}
      {open ? (
        <ConfirmDialog
          title={title}
          message={message}
          confirmLabel={confirmLabel}
          pending={pending}
          onCancel={() => {
            if (!pending) setOpen(false);
          }}
          onConfirm={() => {
            const data = snapshot();
            if (!data) return;
            startTransition(async () => {
              try {
                await action(data);
              } finally {
                setOpen(false);
              }
            });
          }}
        />
      ) : null}
    </form>
  );
}
