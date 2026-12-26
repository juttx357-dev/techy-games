import { ArrowRight, BookOpen, CalendarDays, GraduationCap, Infinity as InfinityIcon, Play, Route as RouteIcon } from 'lucide-react';
import type { Route } from '../components/TopBar';
import GlassButton from '../components/GlassButton';
import ScorePill from '../components/ScorePill';
import { getProgress } from '../utils/storage';
import { todayUtcDate } from '../engine/prng';
import styles from './HubView.module.css';

interface HubViewProps {
  onNavigate: (route: Route) => void;
}

const EXAMPLE = ['COLD', 'CORD', 'CARD', 'WARD', 'WARM'];

export default function HubView({ onNavigate }: HubViewProps) {
  const progress = getProgress();
  const today = todayUtcDate();

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.eyebrow}>Techy. WordMorph</div>
        <h1 className={styles.title}>Morph one word into another,<br />one letter at a time.</h1>
        <p className={styles.subtitle}>
          Change exactly one letter per rung to turn the start word into the target word.
          Endless unique levels, a global Daily Morph, and a calm guide &amp; trainer.
        </p>
        <div className={styles.example} aria-label="Example ladder: Cold to Warm in four steps">
          {EXAMPLE.map((word, i) => (
            <span key={word} className={styles.exampleStep}>
              {i > 0 ? <span className={styles.arrow} aria-hidden="true">→</span> : null}
              <span className={`${styles.exampleWord} ${i > 0 && i < EXAMPLE.length - 1 ? styles.exampleMid : ''}`}>{word}</span>
            </span>
          ))}
        </div>
      </section>

      {progress.solvedCount > 0 ? (
        <section className={styles.pills} aria-label="Your progress">
          <ScorePill label="Solved" value={progress.solvedCount} />
          <ScorePill label="Best Par Streak" value={progress.bestParStreak} />
        </section>
      ) : null}

      <section className={styles.cards}>
        <article className={styles.card}>
          <div className={styles.cardIcon} aria-hidden="true">
            <Play strokeWidth={1.75} size={22} />
          </div>
          <h2 className={styles.cardTitle}>Play Studio</h2>
          <p className={styles.cardText}>
            Endless unique levels on Easy, Medium and Hard — plus the Daily Morph, the same
            Medium puzzle for everyone on Earth today (<span className="nums">{today}</span>, UTC).
          </p>
          <GlassButton variant="primary" icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => onNavigate('play')}>
            Play now
          </GlassButton>
        </article>

        <article className={styles.card}>
          <div className={styles.cardIcon} aria-hidden="true">
            <BookOpen strokeWidth={1.75} size={22} />
          </div>
          <h2 className={styles.cardTitle}>Guide &amp; Trainer</h2>
          <p className={styles.cardText}>
            Four tiny guided ladders that teach the one-letter rule, bridge words, and the
            classic Cold → Warm morph. Completed lessons earn a checkmark.
          </p>
          <GlassButton icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => onNavigate('trainer')}>
            Open trainer
          </GlassButton>
        </article>
      </section>

      <section className={styles.how} aria-label="How it works">
        <div className={styles.howItem}>
          <RouteIcon strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>One letter per rung.</strong> COLD → CORD → CARD.</span>
        </div>
        <div className={styles.howItem}>
          <InfinityIcon strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Never the same pair twice</strong> in the endless studio.</span>
        </div>
        <div className={styles.howItem}>
          <CalendarDays strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>One Daily Morph a day,</strong> reset at midnight UTC.</span>
        </div>
        <div className={styles.howItem}>
          <GraduationCap strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Hints cost your Exact Par badge.</strong> Solve clean to earn it.</span>
        </div>
      </section>
    </main>
  );
}
