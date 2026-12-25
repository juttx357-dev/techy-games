import { Check } from 'lucide-react';
import type { ThemeId } from '../engine/types';
import styles from './ThemePicker.module.css';

const THEMES: Array<{ id: ThemeId; label: string; light: string; dark: string }> = [
  { id: 'ivory', label: 'Warm Ivory', light: '#FBF6EC', dark: '#E9A86B' },
  { id: 'slate', label: 'Cool Slate', light: '#F4F7FA', dark: '#57779F' },
  { id: 'sage', label: 'Soft Sage', light: '#F6F9EF', dark: '#74945C' },
];

interface ThemePickerProps {
  value: ThemeId;
  onChange: (theme: ThemeId) => void;
}

export default function ThemePicker({ value, onChange }: ThemePickerProps) {
  return (
    <div className={styles.picker} role="group" aria-label="Board theme">
      {THEMES.map((theme) => (
        <button
          key={theme.id}
          type="button"
          className={`${styles.swatch} ${value === theme.id ? styles.selected : ''}`}
          aria-label={`${theme.label} theme`}
          aria-pressed={value === theme.id}
          title={theme.label}
          onClick={() => onChange(theme.id)}
        >
          <span className={styles.mini} aria-hidden="true">
            <span style={{ background: theme.light }} />
            <span style={{ background: theme.dark }} />
            <span style={{ background: theme.dark }} />
            <span style={{ background: theme.light }} />
          </span>
          {value === theme.id ? (
            <span className={styles.tick} aria-hidden="true">
              <Check strokeWidth={1.75} size={12} />
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
