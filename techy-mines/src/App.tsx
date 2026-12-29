import { useCallback, useEffect, useState } from 'react';
import TopBar from './components/TopBar';
import type { Route } from './components/TopBar';
import HubView from './views/HubView';
import GameView from './views/GameView';
import TrainerView from './views/TrainerView';
import { getTheme, setTheme } from './utils/storage';
import type { ThemeId } from './engine/types';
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
  const [theme, setThemeState] = useState<ThemeId>(() => getTheme());
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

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

  const handleThemeChange = useCallback((next: ThemeId): void => {
    setThemeState(next);
    setTheme(next);
  }, []);

  const handleToggleMute = useCallback((): void => {
    setMuted((current) => {
      const next = !current;
      setSoundMuted(next);
      if (!next) {
        window.setTimeout(() => playTap(), 0);
      }
      return next;
    });
  }, []);

  return (
    <div className={styles.shell} data-theme={theme}>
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
      {route === 'play' ? <GameView onReturnHub={() => navigate('hub')} /> : null}
      {route === 'trainer' ? <TrainerView /> : null}

      <div className={styles.watermark} aria-hidden="true">
        Techy.
      </div>
    </div>
  );
}
