import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './GlassButton.module.css';

interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: ReactNode;
}

export default function GlassButton({
  variant = 'secondary',
  icon,
  children,
  className,
  type = 'button',
  ...rest
}: GlassButtonProps) {
  const classes = [styles.button, styles[variant], className ?? ''].filter(Boolean).join(' ');
  return (
    <button type={type} className={classes} {...rest}>
      {icon ? <span className={styles.icon} aria-hidden="true">{icon}</span> : null}
      {children}
    </button>
  );
}
