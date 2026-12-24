import { ArrowRight, BookOpen, Bot, Play } from 'lucide-react';
import Logo from '../components/Logo';
import type { Route } from '../components/TopBar';
import styles from './HubView.module.css';

interface HubViewProps {
  onNavigate: (route: Route) => void;
}

export default function HubView({ onNavigate }: HubViewProps) {
  return (
    <main className={styles.hub}>
      <div className={styles.hero}>
        <span className={styles.eyebrow}>
          <Logo small /> Techy. Chess
        </span>
        <h1 className={styles.title}>A calm place to play, and to learn.</h1>
        <p className={styles.sub}>
          Full rules, gentle guidance, and a robot that meets you where you are — from your very
          first pawn move to castling and checkmate.
        </p>
      </div>

      <div className={styles.cards}>
        <button
          type="button"
          className={styles.card}
          onClick={() => onNavigate('play')}
          aria-label="Open Play, the game studio"
        >
          <span className={styles.cardIcon} aria-hidden="true">
            <Play strokeWidth={1.75} size={24} />
          </span>
          <span className={styles.cardTitle}>Play</span>
          <span className={styles.cardKicker}>Game Studio</span>
          <span className={styles.cardBody}>
            Pass-and-play with a friend on this screen, or face the robot at four levels — from a
            forgiving Beginner to a Master thinking 1,500&nbsp;ms deep.
          </span>
          <span className={styles.cardTags}>
            <span className={styles.tag}>
              <Bot strokeWidth={1.75} size={14} aria-hidden="true" /> Player vs Robot
            </span>
            <span className={styles.tag}>Two players</span>
          </span>
          <span className={styles.cardCta}>
            Enter the studio <ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          className={styles.card}
          onClick={() => onNavigate('trainer')}
          aria-label="Open Trainer, the chess academy"
        >
          <span className={styles.cardIcon} aria-hidden="true">
            <BookOpen strokeWidth={1.75} size={24} />
          </span>
          <span className={styles.cardTitle}>Guide &amp; Trainer</span>
          <span className={styles.cardKicker}>Chess Academy</span>
          <span className={styles.cardBody}>
            Eight short levels, from finding h1 to escaping check. Hands-on boards, gentle hints,
            and every special move — castling, en passant and promotion included.
          </span>
          <span className={styles.cardTags}>
            <span className={styles.tag}>8 levels</span>
            <span className={styles.tag}>Learn by doing</span>
          </span>
          <span className={styles.cardCta}>
            Start learning <ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />
          </span>
        </button>
      </div>

      <p className={styles.foot}>Works beautifully on phones and laptops. Your theme, sound and lesson progress stay on this device.</p>
    </main>
  );
}
