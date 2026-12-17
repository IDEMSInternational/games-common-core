import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BoardPalette, PaletteChoice, paletteLayout } from './board-palette';

const CHOICES: PaletteChoice[] = [
  { value: 1, label: 'One' },
  { value: 2, label: 'Two' },
];

@Component({
  imports: [BoardPalette],
  template: `
    <svg (pointerdown)="boardTouched = true">
      <g boardPalette [board]="board" [choices]="choices" [(picked)]="picked" [hint]="hint()" />
      <g
        boardPalette
        class="marked"
        [board]="board"
        [choices]="choices"
        [(picked)]="picked"
        [marked]="marked()"
        (choose)="chosen.push($event)"
      />
      <g boardPalette class="drawn" [board]="board" [choices]="choices" [(picked)]="picked">
        <ng-template let-choice>
          <svg:circle class="drawn" [attr.r]="choice.value / 10" />
        </ng-template>
      </g>
    </svg>
  `,
})
class PaletteHost {
  readonly board = { w: 10, h: 8 };
  readonly choices = CHOICES;
  readonly picked = signal(1);
  readonly hint = signal<number | null>(null);
  readonly marked = signal<number[]>([2]);
  readonly chosen: number[] = [];
  boardTouched = false;
}

describe('BoardPalette', () => {
  let fixture: ComponentFixture<PaletteHost>;
  const host = () => fixture.componentInstance;
  const choices = () =>
    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        'g[boardPalette]:not(.drawn):not(.marked) .choice',
      ),
    );

  beforeEach(async () => {
    fixture = TestBed.createComponent(PaletteHost);
    await fixture.whenStable();
  });

  it('lays its choices out in a centred row under the board, sized to its width', () => {
    const { slots, height } = paletteLayout({ w: 10, h: 8 }, 2);
    expect(slots.map((s) => [+s.x.toFixed(2), s.y, s.size])).toEqual([
      [3.45, 8.7, 1.3],
      [5.25, 8.7, 1.3],
    ]);
    expect(height).toBeCloseTo(2);
  });

  it('keeps more than 5 choices in one row, smaller, spanning the board', () => {
    expect(paletteLayout({ w: 10, h: 8 }, 5).slots[0].size).toBeCloseTo(1.3); // still full size
    const { slots, height } = paletteLayout({ w: 10, h: 8 }, 9);
    expect(new Set(slots.map((s) => s.y))).toEqual(new Set([8.7]));
    const size = slots[0].size;
    expect(size).toBeLessThan(1.3);
    const last = slots[8];
    expect(slots[0].x + last.x + size).toBeCloseTo(10); // centred
    expect(last.x + size - slots[0].x).toBeCloseTo(9.6); // 96% of the board's width
    expect(height).toBeCloseTo(0.7 + size);
  });

  it('lets a tap pick a choice up to halfway to the next', () => {
    for (const count of [2, 9]) {
      const { slots } = paletteLayout({ w: 10, h: 8 }, count);
      const [a, b] = slots;
      expect(a.x + a.size + a.reach).toBeCloseTo(b.x - b.reach);
    }
  });

  it('shows each choice by its label, and which one is picked', () => {
    expect(choices().map((c) => c.getAttribute('aria-label'))).toEqual(['One', 'Two']);
    expect(choices().map((c) => c.textContent!.trim())).toEqual(['One', 'Two']);
    expect(choices().map((c) => c.getAttribute('aria-checked'))).toEqual(['true', 'false']);
  });

  it('picks a choice touched in the gap beside it', async () => {
    choices()[1]
      .querySelector('.reach')!
      .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await fixture.whenStable();
    expect(host().picked()).toBe(2);
  });

  it('picks a choice on touch, without the board taking the touch', async () => {
    choices()[1].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await fixture.whenStable();
    expect(host().picked()).toBe(2);
    expect(choices().map((c) => c.getAttribute('aria-checked'))).toEqual(['false', 'true']);
    expect(host().boardTouched).toBe(false);
  });

  it('points out a choice (the tutorial)', async () => {
    expect(choices().some((c) => c.querySelector('.board-hint'))).toBe(false);
    host().hint.set(2);
    await fixture.whenStable();
    expect(choices().map((c) => !!c.querySelector('.board-hint'))).toEqual([false, true]);
  });

  it('marks the choices a square chosen first holds, and reports presses', async () => {
    const marked = () =>
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('g.marked .choice'));
    expect(marked().map((c) => c.getAttribute('role'))).toEqual(['button', 'button']);
    expect(marked().map((c) => c.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    host().marked.set([1, 2]);
    await fixture.whenStable();
    expect(marked().map((c) => c.classList.contains('picked'))).toEqual([true, true]);

    marked()[1].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    marked()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(host().chosen).toEqual([2, 1]);
    expect(host().picked()).toBe(1); // left alone
    expect(host().boardTouched).toBe(false);
  });

  it("draws each choice the game's way when it gives a template", () => {
    const drawn = (fixture.nativeElement as HTMLElement).querySelectorAll('circle.drawn');
    expect(Array.from(drawn, (c) => c.getAttribute('r'))).toEqual(['0.1', '0.2']);
  });
});
