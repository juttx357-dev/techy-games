import { Check } from 'lucide-react';
import type { BoardThemeId } from '../utils/storage';
import styles from './ThemePicker.module.css';

const THEMES: Array<{ id: BoardThemeId; label: string; light: string; dark: string }> = [
  { id: 'green', label: 'Green & White', light: '#EEEED2', dark: '#769656' },
  { id: 'mono', label: 'Black & White', light: '#F0F1F3', dark: '#4B4E54' },
  { id: 'brown', label: 'Brown & White', light: '#F0D9B5', dark: '#B58863' },
];

interface ThemePickerProps {
  value: BoardThemeId;
  onChange: (theme: BoardThemeId) => void;
}

export default function ThemePicker({ value, onChange }: ThemePickerProps) {
  return (
    <div className={styles.picker} role="group" aria-label="Board colours">
      {THEMES.map((theme) => (
        <button
          key={theme.id}
          type="button"
          className={`${styles.swatch} ${value === theme.id ? styles.selected : ''}`}
          aria-label={`${theme.label} board theme`}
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
