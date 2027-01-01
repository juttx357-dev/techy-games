import { ArrowRight, ArrowUp, BookOpen, Gem, Play, Star, Trophy } from 'lucide-react';
import type { Route } from '../components/TopBar';
import GlassButton from '../components/GlassButton';
import ScorePill from '../components/ScorePill';
import BeamOverlay from '../components/BeamOverlay';
import { getDailyStreak, getProgress } from '../utils/storage';
import styles from './HubView.module.css';

interface HubViewProps {
  onNavigate: (route: Route) => void;
}

const DEMO_SEGMENTS = [
  { x1: 0.5, y1: 2.5, x2: 3.5, y2: 2.5, color: 'amber' as const },
  { x1: 3.5, y1: 2.5, x2: 3.5, y2: 4.5, color: 'amber' as const },
];

function DemoCell({ index }: { index: number }) {
  if (index === 10) {
    return (
      <span className={`${styles.demoCell} ${styles.demoEmitter}`} aria-hidden="true">
        <ArrowUp strokeWidth={1.75} style={{ transform: 'rotate(90deg)' }} aria-hidden="true" />
      </span>
    );
  }
  if (index === 13) {
    return (
      <span className={`${styles.demoCell} ${styles.demoMirror}`} aria-hidden="true">
        <svg viewBox="0 0 100 100" focusable="false">
          <line x1={18} y1={18} x2={82} y2={82} strokeWidth={8} strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  if (index === 23) {
    return (
      <span className={`${styles.demoCell} ${styles.demoTarget}`} aria-hidden="true">
        <Gem strokeWidth={1.75} aria-hidden="true" />
      </span>
    );
  }
  return <span className={`${styles.demoCell} ${styles.demoEmpty}`} aria-hidden="true" />;
}

export default function HubView({ onNavigate }: HubViewProps) {
  const progress = getProgress();
  const streak = getDailyStreak();
  const completedCount = Object.keys(progress.completed).length;
  const starCount = Object.values(progress.completed).filter((record) => record.star).length;

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.eyebrow}>Techy. PrismPath</div>
        <h1 className={styles.title}>Bend the light.<br />Light every crystal.</h1>
        <p className={styles.subtitle}>
          Rotate mirrors and splitters to steer amber, sky, and rose beams across the board.
          Twelve handcrafted levels, a global Daily Prism, and pure optics — no luck involved.
        </p>
        <div className={styles.demo} aria-hidden="true">
          <div className={styles.demoFrame}>
            <div className={styles.demoGrid}>
              {Array.from({ length: 25 }, (_, i) => <DemoCell key={i} index={i} />)}
            </div>
            <BeamOverlay segments={DEMO_SEGMENTS} width={5} height={5} />
          </div>
        </div>
      </section>

      {completedCount > 0 || streak.count > 0 ? (
        <section className={styles.pills} aria-label="Your progress">
          <ScorePill label="Levels Done" value={completedCount} />
          <ScorePill label="Stars" value={starCount} />
          <ScorePill label="Daily Streak" value={streak.count} />
        </section>
      ) : null}

      <section className={styles.cards}>
        <article className={styles.card}>
          <div className={styles.cardIcon} aria-hidden="true">
            <Play strokeWidth={1.75} size={22} />
          </div>
          <h2 className={styles.cardTitle}>Play — PrismPath Studio</h2>
          <p className={styles.cardText}>
            Twelve escalating levels across Intro, Splitters, and Colors &amp; Filters — plus the
            Daily Prism, the same scrambled puzzle for everyone today, with perfect-par stars to chase.
          </p>
          <GlassButton variant="primary" icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => onNavigate('play')}>
            Enter the studio
          </GlassButton>
        </article>

        <article className={styles.card}>
          <div className={styles.cardIcon} aria-hidden="true">
            <BookOpen strokeWidth={1.75} size={22} />
          </div>
          <h2 className={styles.cardTitle}>Optics Guide &amp; Trainer</h2>
          <p className={styles.cardText}>
            Four short interactive drills: 45° mirrors, routing around a wall, beam splitters,
            and recolouring a beam through a filter to match its crystal.
          </p>
          <GlassButton icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => onNavigate('trainer')}>
            Open trainer
          </GlassButton>
        </article>
      </section>

      <section className={styles.how} aria-label="How it works">
        <div className={styles.howItem}>
          <Trophy strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Beat par clean</strong> — at or under par with no hint earns the Perfect Par star.</span>
        </div>
        <div className={styles.howItem}>
          <Star strokeWidth={1.75} size={18} aria-hidden="true" />
          <span><strong>Tap a mirror to spin it 90°.</strong> Dotted pivots rotate; pinned pieces are scenery.</span>
        </div>
      </section>
    </main>
  );
}
