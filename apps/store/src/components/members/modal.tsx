"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** A small accessible modal: role="dialog", labelled by its title, Escape and the backdrop close it, focus moves inside. */
export function Modal({ open, title, onClose, children, footer }: { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    ref.current?.querySelector<HTMLElement>("input, select, textarea, button")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button type="button" aria-label="Close" tabIndex={-1} className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className="relative w-full max-w-lg rounded-2xl border border-border bg-white p-6 shadow-card">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="m-0 text-lg font-medium">{title}</h2>
          <button type="button" aria-label="Close dialog" onClick={onClose} className="grid size-8 place-items-center rounded-lg hover:bg-muted"><X className="size-4" aria-hidden /></button>
        </div>
        <div className="space-y-4">{children}</div>
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

/** Yes/no question before something that cannot be undone. */
export function ConfirmModal({ open, title, message, confirmLabel, busy, onConfirm, onClose }: {
  open: boolean; title: string; message: string; confirmLabel: string; busy?: boolean; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onClose} footer={<>
      <button type="button" onClick={onClose} className="h-10 rounded-full border border-border px-5 text-sm font-medium hover:bg-muted">Cancel</button>
      <button type="button" onClick={onConfirm} disabled={busy} className="h-10 rounded-full bg-destructive px-5 text-sm font-medium text-white hover:brightness-110 disabled:opacity-60">{confirmLabel}</button>
    </>}>
      <p className="m-0 text-sm text-muted-foreground">{message}</p>
    </Modal>
  );
}
