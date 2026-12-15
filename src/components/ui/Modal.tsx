"use client";

import { cn } from "@/lib/utils";
import { createPortal } from "react-dom";
import { useEffect, useRef } from "react";
import Button from "./Button";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  fullScreenOnMobile?: boolean;
  centerOnMobile?: boolean;
}

export default function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
  fullScreenOnMobile = true,
  centerOnMobile = false,
}: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const sizes = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
  };

  const modal = (
    <div
      ref={overlayRef}
      className={cn(
        "fixed inset-0 z-[1000] flex justify-center overflow-y-auto bg-text-primary/50 p-4",
        centerOnMobile ? "items-center" : "items-end sm:items-center"
      )}
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || "Dialog"}
        className={cn(
          "relative flex w-full flex-col overflow-hidden bg-surface shadow-elevated",
          fullScreenOnMobile
            ? "min-h-[100dvh] rounded-none border-0 sm:min-h-0 sm:max-h-[90dvh] sm:rounded-2xl sm:border sm:border-border"
            : "my-auto max-h-[calc(100dvh-2rem)] rounded-2xl border border-border",
          sizes[size],
          "shrink-0"
        )}
      >
        {title && (
          <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
            <h2 className="truncate font-heading text-base font-semibold text-text-primary">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-text-muted hover:bg-primary-light hover:text-primary"
              aria-label="Close"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer && (
          <div className="sticky bottom-0 flex shrink-0 flex-col gap-2 border-t border-border bg-surface px-4 py-3 sm:flex-row sm:justify-end">
            {footer}
          </div>
        )}
        {!footer && !title && (
          <div className="absolute right-2 top-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  // Rendering at document.body prevents transformed, clipped, or stacked parent
  // containers (such as the agent profile dropdown) from moving/cropping dialogs.
  return createPortal(modal, document.body);
}
