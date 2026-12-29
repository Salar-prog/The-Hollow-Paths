/**
 * Shrine puzzle: ring three resonant bells in the order taught by the Echo
 * memory. Pure and testable.
 */
export class EchoPuzzle {
  readonly solution: readonly string[];
  private step = 0;
  private solvedFlag = false;

  constructor(solution: readonly string[]) {
    this.solution = [...solution];
  }

  get progress(): number {
    return this.step;
  }

  get solved(): boolean {
    return this.solvedFlag;
  }

  get expected(): string | null {
    return this.solvedFlag ? null : (this.solution[this.step] ?? null);
  }

  /**
   * Ring one bell. A correct ring advances the sequence; a wrong ring resets
   * the whole sequence so the pattern must be replayed from the start.
   */
  ring(id: string): 'correct' | 'wrong' | 'solved' | 'ignored' {
    if (this.solvedFlag) return 'ignored';
    if (id === this.solution[this.step]) {
      this.step++;
      if (this.step >= this.solution.length) {
        this.solvedFlag = true;
        return 'solved';
      }
      return 'correct';
    }
    this.step = 0;
    return 'wrong';
  }

  reset(): void {
    this.step = 0;
    this.solvedFlag = false;
  }
}

export const SHRINE_SOLUTION = ['reed', 'deep', 'crane'] as const;
