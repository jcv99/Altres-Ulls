import { useEffect, useRef, type PointerEvent, type ReactNode, type RefObject } from 'react';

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

function isBackdropEvent(event: PointerEvent<HTMLDialogElement>): boolean {
  if (event.target !== event.currentTarget) return false;
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
}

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
  const backdropPress = useRef<{ pointerId: number; releasedOutside: boolean } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      capturedOpenerRef.current = openerRef?.current
        ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      dialog.showModal();
      initialFocusRef?.current?.focus();
    } else if (!open && dialog.open) {
      backdropPress.current = null;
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
    onPointerDown={(event) => {
      if (!event.isPrimary) return;
      backdropPress.current = event.button === 0 && isBackdropEvent(event)
        ? { pointerId: event.pointerId, releasedOutside: false }
        : null;
    }}
    onPointerUp={(event) => {
      const press = backdropPress.current;
      if (press?.pointerId === event.pointerId) {
        // Touch can keep the dialog as its target even after the pointer moves inside.
        press.releasedOutside = isBackdropEvent(event);
      }
    }}
    onPointerCancel={(event) => {
      if (backdropPress.current?.pointerId === event.pointerId) backdropPress.current = null;
    }}
    onClick={(event) => {
      const press = backdropPress.current;
      backdropPress.current = null;
      if (press?.releasedOutside && event.detail > 0 && event.target === event.currentTarget) onDismiss();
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
