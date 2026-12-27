import { ArrowRight, BookOpen, Play, Route as RouteIcon, Trophy } from 'lucide-react';
import type { Route } from '../components/TopBar';
import GlassButton from '../components/GlassButton';
import ScorePill from '../components/ScorePill';
import { Mark } from '../components/ClassicBoard';
import { getScores } from '../utils/storage';
import styles from './HubView.module.css';

interface HubViewProps {
  onNavigate: (route: Route) => void;
}

const DEMO_CELLS: Array<'X' | 'O' | null> = [
  'X', 'O', 'X',
  'O', 'X', 'O',
  null, 'O', 'X',
];

export default function HubView({ onNavigate }: HubViewProps) {
  const scores = getScores();
  const totalGames = scores.pvp.X + scores.pvp.O + scores.pvp.D + scores.ai.X + scores.ai.O + scores.ai.D;

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.eyebrow}>Techy. Tic-Tac-Toe</div>
        <h1 className={styles.title}>Three in a row.<br />Nothing else matters.</h1>
        <p className={styles.subtitle}>
          The timeless 3×3 duel, distilled: claim the centre, block threats, build forks —
          against a friend on this device or a four-level robot that takes its time.
        </p>
        <div className={styles.demo} aria-hidden="true">
          {DEMO_CELLS.map((value, i) => (
            <span key={i} className={styles.demoCell}>
              {value ? <Mark player={value} className={value === 'X' ? styles.demoX : styles.demoO} /> : null}
            </span>
          ))}
        </div>
      </section>

      {totalGames > 0 ? (
        <section className={styles.pills} aria-label="Your match scores">
          <ScorePill label="X Wins" value={scores.pvp.X + scores.ai.X} />
          <ScorePill label="O Wins" value={scores.pvp.O + scores.ai.O} />
          <ScorePill label="Draws" value={scores.pvp.D + scores.ai.D} />
        </section>
      ) : null}

      <section className={styles.cards}>
        <article className={styles.card}>
          <div className={styles.cardIcon} aria-hidden="true">
            <Play strokeWidth={1.75} size={22} />
          </div>
          <h2 className={styles.cardTitle}>Play — 3×3 Arena</h2>
          <p className={styles.cardText}>
            Local pass-and-play for two, or take on the robot across four levels: Beginner,
            Casual, Club and Master. Exact undo, auto-save, and a persistent match scoreboard.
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
            Five interactive drills: take the centre, finish your row, block threats, and
            build a winning fork — each one a small position to solve on the board.
          </p>
          <GlassButton icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => onNavigate('trainer')}>
            Open trainer
          </GlassButton>
        </article>
      </section>

      <section className={styles.how} aria-label="How it works">
        <div className={styles.howItem}>
          <RouteIcon strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Three in a row wins</strong> — rows, columns, and both diagonals count.</span>
        </div>
        <div className={styles.howItem}>
          <Trophy strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Perfect play draws.</strong> Master never loses — try to hold the draw.</span>
        </div>
      </section>
    </main>
  );
}
