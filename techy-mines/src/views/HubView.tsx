import { ArrowRight, BadgeCheck, Bomb, Flag, Play, Timer } from 'lucide-react';
import type { Route } from '../components/TopBar';
import GlassButton from '../components/GlassButton';
import ScorePill from '../components/ScorePill';
import { getBestTimes, getDailyStreak } from '../utils/storage';
import { todayUtcDate } from '../engine/prng';
import styles from './HubView.module.css';

interface HubViewProps {
  onNavigate: (route: Route) => void;
}

type DemoKind = 'empty' | 'hidden' | 'flag' | 'mine' | 1 | 2 | 3;

const DEMO: DemoKind[] = [
  'hidden', 1, 'hidden', 'flag', 2,
  1, 2, 3, 2, 'hidden',
  'hidden', 2, 'flag', 3, 1,
  1, 2, 2, 1, 'hidden',
  'hidden', 'hidden', 1, 'hidden', 'mine',
];

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function HubView({ onNavigate }: HubViewProps) {
  const best = getBestTimes();
  const streak = getDailyStreak();
  const today = todayUtcDate();
  const hasBest = best.easy !== null || best.medium !== null || best.hard !== null;

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.eyebrow}>Techy. Mines</div>
        <h1 className={styles.title}>No luck.<br />Pure deduction.</h1>
        <p className={styles.subtitle}>
          Every board is generated after your first click and verified solvable by logic alone —
          single clues, subsets, and the global mine count. If it can be solved, it never asks you to guess.
        </p>
        <div className={styles.demo} aria-hidden="true">
          {DEMO.map((kind, i) => (
            <span key={i} className={`${styles.demoCell} ${kind === 'hidden' ? styles.demoHidden : styles.demoOpen}`}>
              {kind === 'flag' ? <Flag strokeWidth={1.75} size={15} className={styles.demoFlag} aria-hidden="true" /> : null}
              {kind === 'mine' ? <Bomb strokeWidth={1.75} size={16} className={styles.demoMine} aria-hidden="true" /> : null}
              {typeof kind === 'number' ? <span className={`${styles.demoNum} ${styles[`num${kind}`]} nums`}>{kind}</span> : null}
            </span>
          ))}
        </div>
      </section>

      {hasBest || streak.count > 0 ? (
        <section className={styles.pills} aria-label="Your records">
          <ScorePill label="Easy Best" value={best.easy !== null ? formatTime(best.easy) : '—'} />
          <ScorePill label="Medium Best" value={best.medium !== null ? formatTime(best.medium) : '—'} />
          <ScorePill label="Hard Best" value={best.hard !== null ? formatTime(best.hard) : '—'} />
          <ScorePill label="Daily Streak" value={streak.count} />
        </section>
      ) : null}

      <section className={styles.cards}>
        <article className={styles.card}>
          <div className={styles.cardIcon} aria-hidden="true">
            <Play strokeWidth={1.75} size={22} />
          </div>
          <h2 className={styles.cardTitle}>Play — Mines Studio</h2>
          <p className={styles.cardText}>
            Classic Easy (9×9), Medium (12×12) and Hard (16×16), plus the Daily Board — the same
            verified 12×12 puzzle for everyone on Earth today (<span className="nums">{today}</span>, UTC),
            with one official attempt per day.
          </p>
          <GlassButton variant="primary" icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => onNavigate('play')}>
            Start sweeping
          </GlassButton>
        </article>

        <article className={styles.card}>
          <div className={styles.cardIcon} aria-hidden="true">
            <Flag strokeWidth={1.75} size={22} />
          </div>
          <h2 className={styles.cardTitle}>Pattern Guide &amp; Trainer</h2>
          <p className={styles.cardText}>
            Five interactive drills teaching real deduction: the 1–1 flag, safe reveals,
            the 1–2–1, chording a satisfied clue, and the 1–2–2–1 corner subset.
          </p>
          <GlassButton icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => onNavigate('trainer')}>
            Open trainer
          </GlassButton>
        </article>
      </section>

      <section className={styles.how} aria-label="How it works">
        <div className={styles.howItem}>
          <BadgeCheck strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Verified zero-guess.</strong> Mines are placed after your first click and proven solvable before you see them.</span>
        </div>
        <div className={styles.howItem}>
          <Flag strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Right-click, long-press, or the Flag toggle</strong> to mark a certain mine.</span>
        </div>
        <div className={styles.howItem}>
          <Timer strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Fair timer.</strong> It starts on your first reveal and pauses when the tab hides.</span>
        </div>
      </section>
    </main>
  );
}
