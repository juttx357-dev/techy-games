import { ArrowRight, BookOpen, Play } from 'lucide-react';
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
          <span className={styles.logoTile} aria-hidden="true">
            2048
          </span>
          Techy. 2048 — Precision Edition
        </span>
        <h1 className={styles.title}>Slide. Merge. Reach 2048.</h1>
        <p className={styles.sub}>
          A calm, tactile take on the classic puzzle — silky tile animations, honest clocks-off
          thinking, a global Daily Challenge, and a strategy trainer that teaches the patterns
          behind consistent wins.
        </p>
      </div>

      <div className={styles.cards}>
        <button
          type="button"
          className={styles.card}
          onClick={() => onNavigate('play')}
          aria-label="Open Play, the 2048 studio"
        >
          <span className={styles.cardIcon} aria-hidden="true">
            <Play strokeWidth={1.75} size={24} />
          </span>
          <span className={styles.cardTitle}>Play</span>
          <span className={styles.cardKicker}>2048 Studio</span>
          <span className={styles.cardBody}>
            Classic on 3×3, 4×4 or 5×5 with auto-save and per-size bests — or today’s Daily
            Challenge, the same seeded board for every player worldwide.
          </span>
          <span className={styles.cardTags}>
            <span className={styles.tag}>Classic</span>
            <span className={styles.tag}>Daily Challenge</span>
            <span className={styles.tag}>Undo</span>
          </span>
          <span className={styles.cardCta}>
            Enter the studio <ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          className={styles.card}
          onClick={() => onNavigate('trainer')}
          aria-label="Open Trainer, the strategy guide"
        >
          <span className={styles.cardIcon} aria-hidden="true">
            <BookOpen strokeWidth={1.75} size={24} />
          </span>
          <span className={styles.cardTitle}>Strategy Guide</span>
          <span className={styles.cardKicker}>Trainer</span>
          <span className={styles.cardBody}>
            Five hands-on mini-drills: corner locking, the snake pattern, full-row discipline and
            chain merges — the exact habits that make 2048 wins consistent.
          </span>
          <span className={styles.cardTags}>
            <span className={styles.tag}>5 levels</span>
            <span className={styles.tag}>Learn by sliding</span>
          </span>
          <span className={styles.cardCta}>
            Start training <ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />
          </span>
        </button>
      </div>

      <p className={styles.foot}>Your boards auto-save on this device — refresh any time and pick up right where you left off.</p>
    </main>
  );
}
