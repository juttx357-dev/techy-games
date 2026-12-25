import { useEffect } from 'react';
import type { ReactNode } from 'react';
import GlassButton from './GlassButton';
import styles from './ConfirmPopover.module.css';

interface ConfirmPopoverProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  children: ReactNode;
}

/** Inline frosted confirmation popover anchored to its trigger — never a native dialog. */
export default function ConfirmPopover({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
  children,
}: ConfirmPopoverProps) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  return (
    <span className={styles.wrap}>
      {children}
      {open ? (
        <span className={styles.panel} role="dialog" aria-label={title}>
          <span className={styles.title}>{title}</span>
          <span className={styles.body}>{body}</span>
          <span className={styles.actions}>
            <GlassButton onClick={onCancel}>Cancel</GlassButton>
            <GlassButton variant="danger" onClick={onConfirm} autoFocus>
              {confirmLabel}
            </GlassButton>
          </span>
        </span>
      ) : null}
    </span>
  );
}
