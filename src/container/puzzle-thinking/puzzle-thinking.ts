import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { PuzzleSwitch } from '../puzzle-switch/puzzle-switch';

/**
 * The switches for working a puzzle out on the board (engine/thoughts.ts):
 * "Thinking", whose Keep and Discard settle the hypothesis, and, in games
 * with numbers to note, "Possibilities". At most one is on: turning one on
 * turns the other off. Keep and Discard show while thinking, or while a
 * hypothesis is left on the board. Goes under the board, with the game's
 * other tools:
 *
 * ```html
 * <puzzle-thinking
 *   puzzleTools
 *   [(thinking)]="thinking"
 *   [(possibilities)]="possibilities"
 *   [offerPossibilities]="true"
 *   [hasThoughts]="hasThoughts()"
 *   thinkingDescription="Taps try out a height, to keep or discard"
 *   (keep)="..."
 *   (discard)="..."
 * />
 * ```
 */
@Component({
  selector: 'puzzle-thinking',
  imports: [PuzzleSwitch],
  templateUrl: './puzzle-thinking.html',
  styleUrl: './puzzle-thinking.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PuzzleThinking {
  /** Thinking mode: what the player enters is a hypothesis. */
  readonly thinking = model(false);
  /** Possibilities mode: what the player enters is a small number noted in a square. */
  readonly possibilities = model(false);
  /** Whether the game has possibilities (else only Thinking shows). */
  readonly offerPossibilities = input(false);
  /** Whether a hypothesis is on the board (Keep and Discard have something to do). */
  readonly hasThoughts = input(false);
  /** What thinking does, in the game's words (a tooltip, read by screen readers). */
  readonly thinkingDescription = input('');
  /** What possibilities do, in the game's words. */
  readonly possibilitiesDescription = input('');

  /** The hypothesis held: its entries become ordinary ones. */
  readonly keep = output();
  /** The hypothesis failed: its entries go. */
  readonly discard = output();

  protected setThinking(on: boolean): void {
    this.thinking.set(on);
    if (on) this.possibilities.set(false);
  }

  protected setPossibilities(on: boolean): void {
    this.possibilities.set(on);
    if (on) this.thinking.set(false);
  }
}
