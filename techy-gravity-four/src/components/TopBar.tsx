import { BookOpen, LayoutGrid, Play, Volume2, VolumeX } from 'lucide-react';
import type { ThemeId } from '../engine/types';
import ThemePicker from './ThemePicker';
import styles from './TopBar.module.css';

export type Route = 'hub' | 'play' | 'trainer';

interface TopBarProps {
  route: Route;
  onNavigate: (route: Route) => void;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  muted: boolean;
  onToggleMute: () => void;
}

const NAV: Array<{ id: Route; label: string; icon: typeof LayoutGrid }> = [
  { id: 'hub', label: 'Hub', icon: LayoutGrid },
  { id: 'play', label: 'Play', icon: Play },
  { id: 'trainer', label: 'Trainer', icon: BookOpen },
];

export default function TopBar({ route, onNavigate, theme, onThemeChange, muted, onToggleMute }: TopBarProps) {
  return (
    <header className={styles.bar}>
      <button type="button" className={styles.brand} onClick={() => onNavigate('hub')} aria-label="Techy. Gravity Four — return to hub">
        <span className={styles.logoTile} aria-hidden="true">
          <span className={styles.logoDot} />
          <span className={styles.logoDot} />
          <span className={styles.logoDotRing} />
          <span className={styles.logoDot} />
        </span>
        <span className={styles.brandText}>Techy. Gravity Four</span>
      </button>

      <nav className={styles.nav} aria-label="Main">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`${styles.navBtn} ${route === id ? styles.navActive : ''}`}
            aria-current={route === id ? 'page' : undefined}
            onClick={() => onNavigate(id)}
          >
            <Icon strokeWidth={1.75} size={16} aria-hidden="true" />
            <span className={styles.navLabel}>{label}</span>
          </button>
        ))}
      </nav>

      <span className={styles.spacer} />

      <div className={styles.controls}>
        <ThemePicker value={theme} onChange={onThemeChange} />
        <button
          type="button"
          className={styles.soundBtn}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          aria-pressed={muted}
          title={muted ? 'Sound off' : 'Sound on'}
          onClick={onToggleMute}
        >
          {muted ? <VolumeX strokeWidth={1.75} size={18} aria-hidden="true" /> : <Volume2 strokeWidth={1.75} size={18} aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}
