import { Difficulty } from '../types';

/**
 * Adaptive difficulty manager
 * - 3 correct answers → level up
 * - 2 wrong answers → level down
 * - Levels: 1-3 only
 */

export class DifficultyManager {
  private correctCount: number = 0;
  private wrongCount: number = 0;
  private currentLevel: Difficulty;

  constructor(startLevel: Difficulty = 1) {
    this.currentLevel = startLevel;
  }

  recordCorrect(): void {
    this.correctCount++;
    this.wrongCount = 0; // Reset wrong streak
  }

  recordWrong(): void {
    this.wrongCount++;
    this.correctCount = 0; // Reset correct streak
  }

  getDifficultyAdjustment(): Difficulty | null {
    if (this.correctCount >= 3 && this.currentLevel < 3) {
      this.currentLevel = Math.min(3, (this.currentLevel + 1) as Difficulty) as Difficulty;
      this.resetCounts();
      return this.currentLevel;
    }

    if (this.wrongCount >= 2 && this.currentLevel > 1) {
      this.currentLevel = Math.max(1, (this.currentLevel - 1) as Difficulty) as Difficulty;
      this.resetCounts();
      return this.currentLevel;
    }

    return null;
  }

  getCurrentLevel(): Difficulty {
    return this.currentLevel;
  }

  getProgress(): { correct: number; wrong: number; needed: number } {
    if (this.currentLevel < 3) {
      return {
        correct: this.correctCount,
        wrong: 0,
        needed: 3,
      };
    }
    return {
      correct: 0,
      wrong: this.wrongCount,
      needed: 2,
    };
  }

  private resetCounts(): void {
    this.correctCount = 0;
    this.wrongCount = 0;
  }
}

/**
 * Memory board size: the age band sets the base number of pairs and the
 * level adds or removes one, so a struggling child gets a smaller board and
 * a confident one a bigger board. Fixed for the whole board, which is why
 * the activity uses the level at the start of the session.
 */
export function memoryPairCount(ageBand: string, level: number): number {
  // Kept small: a big board takes long enough that kids drift off
  const base: Record<string, number> = { '3-4': 3, '5-6': 3, '7-8': 4, '9-10': 5 };
  return Math.max(2, Math.min(6, (base[ageBand] ?? 4) + (level - 2)));
}

/** How long Memory shows every card face-up before the game starts (ms) */
export function memoryPeekMs(ageBand: string, level: number): number {
  if (level <= 1) return 3000;
  if (level === 2 && (ageBand === '3-4' || ageBand === '5-6')) return 2000;
  return 0;
}
