import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { customSizeLabel } from '../daily-store';
import { generating } from '../generating';
import { PuzzleFireworks } from '../puzzle-fireworks/puzzle-fireworks';
import { PuzzleSwitch } from '../puzzle-switch/puzzle-switch';
import { ShellControls, SizeControls, formatTime } from '../shell-controls';

/** Value of the size menu's "Custom…" option. */
const CUSTOM = 'custom';
/** The size menu's item for the custom puzzle being played. */
const CURRENT = 'current';

/**
 * The common frame every game sits in: title, game menu (free and timed
 * play), day and clock (daily puzzle), count and time left (Beat the
 * clock) or rungs and clock (ladder), the board, and the undo/redo bar.
 * The game's board is projected into the middle; game-specific tools can
 * be projected with the `puzzleTools` attribute.
 */
@Component({
  selector: 'puzzle-shell',
  imports: [PuzzleFireworks, PuzzleSwitch],
  templateUrl: './puzzle-shell.html',
  styleUrl: './puzzle-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKey($event)',
  },
})
export class PuzzleShell {
  readonly controls = input.required<ShellControls>();
  /** The player asked how to play. */
  readonly help = output<void>();
  /** The player asked to go back (to the home or Challenges page). */
  readonly back = output<void>();

  /** A slow puzzle is being made: the board is covered by a spinner. */
  protected readonly generating = generating;
  protected readonly CUSTOM = CUSTOM;
  protected readonly CURRENT = CURRENT;
  protected readonly customOpen = signal(false);
  protected readonly customError = signal<string | null>(null);
  protected readonly shareMessage = signal<string | null>(null);
  protected readonly time = formatTime;
  /** The ladder's rungs, 0 to count - 1. */
  protected readonly rungs = (count: number) => Array.from({ length: count }, (_, i) => i);

  protected choosePreset(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value === CUSTOM) {
      this.customError.set(null);
      this.customOpen.set(true);
    } else if (value === CURRENT) {
      this.customOpen.set(false); // back to the custom puzzle being played, as Cancel
    } else {
      this.customOpen.set(false);
      this.sizes()?.newGame(Number(value));
    }
  }

  /** The custom puzzle's size, as the size menu shows it: "10×12", "9×9". */
  protected customSize(controls: SizeControls): string {
    return customSizeLabel(controls.customFields());
  }

  protected chooseDifficulty(event: Event): void {
    this.sizes()?.setDifficulty(Number((event.target as HTMLSelectElement).value));
  }

  protected submitCustom(event: Event): void {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    const values: Record<string, number> = {};
    const controls = this.sizes();
    if (!controls) return;
    for (const field of controls.customFields()) values[field.key] = Number(form.get(field.key));

    const error = controls.newCustomGame(values);
    this.customError.set(error);
    if (!error) this.customOpen.set(false);
  }

  protected async share(controls: { share(): Promise<string | null> }): Promise<void> {
    this.shareMessage.set(await controls.share());
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.target instanceof HTMLInputElement) return; // typing in the custom form
    const controls = this.controls();
    const key = event.key.toLowerCase();
    const command = event.ctrlKey || event.metaKey;
    if ((command && key === 'z' && !event.shiftKey) || (!command && key === 'u')) {
      controls.undo();
    } else if (
      (command && (key === 'y' || (key === 'z' && event.shiftKey))) ||
      (!command && key === 'r')
    ) {
      controls.redo();
    } else if (!command && key === 'n' && (controls.kind === 'free' || controls.kind === 'timed')) {
      controls.newGame();
    } else {
      return;
    }
    event.preventDefault();
  }

  /** The size menu's controls, in free and timed play. */
  private sizes(): SizeControls | null {
    const controls = this.controls();
    return controls.kind === 'free' || controls.kind === 'timed' ? controls : null;
  }
}
