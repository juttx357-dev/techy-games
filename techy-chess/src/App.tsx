import { useCallback, useEffect, useState } from 'react';
import TopBar from './components/TopBar';
import type { Route } from './components/TopBar';
import HubView from './views/HubView';
import GameView from './views/GameView';
import TrainerView from './views/TrainerView';
import { getBoardTheme, setBoardTheme } from './utils/storage';
import type { BoardThemeId } from './utils/storage';
import { isSoundMuted, playTap, setSoundMuted } from './utils/sound';
import styles from './App.module.css';

function routeFromHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '').split(/[?/]/)[0] ?? '';
  if (clean === 'play') return 'play';
  if (clean === 'trainer') return 'trainer';
  return 'hub';
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => routeFromHash(window.location.hash));
  const [theme, setTheme] = useState<BoardThemeId>(() => getBoardTheme());
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());

  useEffect(() => {
    const onHashChange = (): void => setRoute(routeFromHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: Route): void => {
    const targetHash = next === 'hub' ? '#/' : `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(next);
  }, []);

  const handleThemeChange = useCallback((next: BoardThemeId): void => {
    setTheme(next);
    setBoardTheme(next);
  }, []);

  const handleToggleMute = useCallback((): void => {
    setMuted((current) => {
      const next = !current;
      setSoundMuted(next);
      if (!next) {
        // Unmuting: give immediate confirmation feedback.
        window.setTimeout(() => playTap(), 0);
      }
      return next;
    });
  }, []);

  return (
    <div className={styles.shell}>
      {route !== 'hub' ? (
        <TopBar
          route={route}
          onNavigate={navigate}
          theme={theme}
          onThemeChange={handleThemeChange}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
      ) : null}

      {route === 'hub' ? <HubView onNavigate={navigate} /> : null}
      {route === 'play' ? (
        <GameView theme={theme} onThemeChange={handleThemeChange} onReturnHub={() => navigate('hub')} />
      ) : null}
      {route === 'trainer' ? <TrainerView theme={theme} /> : null}

      <div className={styles.watermark} aria-hidden="true">
        Techy.
      </div>
    </div>
  );
}
