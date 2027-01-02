import { ArrowDownToLine, ArrowRight, BookOpen, ChevronDown, Play, Trophy } from 'lucide-react';
import type { Route } from '../components/TopBar';
import GlassButton from '../components/GlassButton';
import ScorePill from '../components/ScorePill';
import { getScores } from '../utils/storage';
import styles from './HubView.module.css';

interface HubViewProps {
  onNavigate: (route: Route) => void;
}

type DemoKind = 0 | 1 | 2;

const DEMO_ROWS: DemoKind[][] = [
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 2, 0, 0, 0],
  [0, 0, 2, 1, 0, 0, 0],
  [1, 1, 1, 1, 2, 2, 0],
];

export default function HubView({ onNavigate }: HubViewProps) {
  const scores = getScores();
  const totalGames =
    scores.pvp.classic.p1 + scores.pvp.classic.p2 + scores.pvp.classic.D +
    scores.pvp.popout.p1 + scores.pvp.popout.p2 + scores.pvp.popout.D +
    scores.ai.classic.p1 + scores.ai.classic.p2 + scores.ai.classic.D +
    scores.ai.popout.p1 + scores.ai.popout.p2 + scores.ai.popout.D;

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.eyebrow}>Techy. Gravity Four</div>
        <h1 className={styles.title}>Drop four.<br />Win the column.</h1>
        <p className={styles.subtitle}>
          The timeless 7×6 duel with smooth disc physics: Classic drops, or Pop Out — where you can
          pull your own bottom disc and watch the whole column fall. Against a friend or a four-level robot.
        </p>
        <div className={styles.demo} aria-hidden="true">
          <div className={styles.demoFrame}>
            <div className={styles.demoGrid}>
              {DEMO_ROWS.flatMap((row, r) =>
                row.map((value, c) => (
                  <span key={`${r}-${c}`} className={styles.demoCell}>
                    {value === 1 ? <span className={`${styles.demoDisc} ${styles.demoP1}`} /> : null}
                    {value === 2 ? (
                      <span className={`${styles.demoDisc} ${styles.demoP2}`}>
                        <span className={styles.demoRing} />
                      </span>
                    ) : null}
                  </span>
                )),
              )}
            </div>
            <span className={styles.demoChevron}>
              <ChevronDown strokeWidth={1.75} size={16} aria-hidden="true" />
            </span>
          </div>
        </div>
      </section>

      {totalGames > 0 ? (
        <section className={styles.pills} aria-label="Your match scores">
          <ScorePill label="P1 Wins" value={scores.pvp.classic.p1 + scores.pvp.popout.p1 + scores.ai.classic.p1 + scores.ai.popout.p1} />
          <ScorePill label="P2 Wins" value={scores.pvp.classic.p2 + scores.pvp.popout.p2 + scores.ai.classic.p2 + scores.ai.popout.p2} />
          <ScorePill label="Draws" value={scores.pvp.classic.D + scores.pvp.popout.D + scores.ai.classic.D + scores.ai.popout.D} />
        </section>
      ) : null}

      <section className={styles.cards}>
        <article className={styles.card}>
          <div className={styles.cardIcon} aria-hidden="true">
            <Play strokeWidth={1.75} size={22} />
          </div>
          <h2 className={styles.cardTitle}>Play — Gravity Arena</h2>
          <p className={styles.cardText}>
            Classic and Pop Out variants, local pass-and-play for two, or take on the robot across
            four levels: Beginner, Casual, Club and Master. Exact undo, auto-save, and separate
            scoreboards per variant and opponent.
          </p>
          <GlassButton variant="primary" icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => onNavigate('play')}>
            Enter the arena
          </GlassButton>
        </article>

        <article className={styles.card}>
          <div className={styles.cardIcon} aria-hidden="true">
            <BookOpen strokeWidth={1.75} size={22} />
          </div>
          <h2 className={styles.cardTitle}>Guide &amp; Trainer</h2>
          <p className={styles.cardText}>
            Five interactive drills: taking the win, blocking threats, building forks, stacking
            verticals, and winning by popping a column out from under the board.
          </p>
          <GlassButton icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => onNavigate('trainer')}>
            Open trainer
          </GlassButton>
        </article>
      </section>

      <section className={styles.how} aria-label="How it works">
        <div className={styles.howItem}>
          <ArrowDownToLine strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Drop to build.</strong> Keys 1–7, arrow keys, or tap a column to drop where it lands.</span>
        </div>
        <div className={styles.howItem}>
          <ChevronDown strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Pop Out flips gravity.</strong> Pull your bottom disc and the column falls a row.</span>
        </div>
        <div className={styles.howItem}>
          <Trophy strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Four in a row wins</strong> — across, down, or either diagonal.</span>
        </div>
      </section>
    </main>
  );
}
