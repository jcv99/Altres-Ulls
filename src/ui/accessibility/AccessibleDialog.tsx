import { useEffect, useRef, type ReactNode, type RefObject } from 'react';

type AccessibleDialogProps = {
  open: boolean;
  labelledBy: string;
  describedBy?: string;
  onDismiss: () => void;
  className?: string;
  openerRef?: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
};

export function AccessibleDialog({
  open,
  labelledBy,
  describedBy,
  onDismiss,
  className,
  openerRef,
  initialFocusRef,
  children,
}: AccessibleDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const capturedOpenerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      capturedOpenerRef.current = openerRef?.current
        ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      dialog.showModal();
      initialFocusRef?.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
      capturedOpenerRef.current?.focus();
    }
  }, [open, initialFocusRef, openerRef]);

  useEffect(() => () => {
    dialogRef.current?.close();
    capturedOpenerRef.current?.focus();
  }, []);

  return <dialog
    ref={dialogRef}
    className={className}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    onCancel={(event) => {
      event.preventDefault();
      onDismiss();
    }}
    onKeyDown={(event) => {
      if (event.key !== 'Tab') return;
      const controls = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }}
  >
    {children}
  </dialog>;
}
