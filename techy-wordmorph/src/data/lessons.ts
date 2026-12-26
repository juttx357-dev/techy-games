export interface Lesson {
  id: string;
  title: string;
  start: string;
  target: string;
  par: number;
  solutionPath: string[];
  intro: string;
  steps: string[];
}

export const LESSONS: Lesson[] = [
  {
    id: 'cold-card',
    title: 'Change only the third letter',
    start: 'COLD',
    target: 'CARD',
    intro: 'Every rung may change exactly one letter. Watch the third letter here.',
    solutionPath: ['COLD', 'CORD', 'CARD'],
    par: 2,
    steps: [
      'COLD → CORD changes the third letter: L becomes R.',
      'CORD → CARD changes the second letter: O becomes A. CARD reached in 2 steps.',
    ],
  },
  {
    id: 'head-seal',
    title: 'Bridge through a neighbour',
    start: 'HEAD',
    target: 'SEAL',
    intro: 'HEAD and SEAL differ in three letters, so a bridge word does the heavy lifting.',
    solutionPath: ['HEAD', 'HEAL', 'SEAL'],
    par: 2,
    steps: [
      'HEAD → HEAL changes the fourth letter: D becomes L.',
      'HEAL → SEAL changes the first letter: H becomes S. SEAL reached in 2 steps.',
    ],
  },
  {
    id: 'game-time',
    title: 'Swap the first letter last',
    start: 'GAME',
    target: 'TIME',
    intro: 'GAME and TIME share AME. Change the outer letters one at a time.',
    solutionPath: ['GAME', 'TAME', 'TIME'],
    par: 2,
    steps: [
      'GAME → TAME changes the first letter: G becomes T.',
      'TAME → TIME changes the second letter: A becomes I. TIME reached in 2 steps.',
    ],
  },
  {
    id: 'cold-warm',
    title: 'The classic four-step ladder',
    start: 'COLD',
    target: 'WARM',
    intro: 'The famous ladder. Four careful single-letter changes morph COLD into WARM.',
    solutionPath: ['COLD', 'CORD', 'CARD', 'WARD', 'WARM'],
    par: 4,
    steps: [
      'COLD → CORD changes the third letter: L becomes R.',
      'CORD → CARD changes the second letter: O becomes A.',
      'CARD → WARD changes the first letter: C becomes W.',
      'WARD → WARM changes the fourth letter: D becomes M. WARM reached in 4 steps.',
    ],
  },
];

export const LESSON_IDS: string[] = LESSONS.map((lesson) => lesson.id);
