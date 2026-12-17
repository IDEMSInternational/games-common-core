import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PuzzleThinking } from './puzzle-thinking';

@Component({
  imports: [PuzzleThinking],
  template: `
    <puzzle-thinking
      [(thinking)]="thinking"
      [(possibilities)]="possibilities"
      [offerPossibilities]="offer()"
      [hasThoughts]="hasThoughts()"
      (keep)="settled.push('keep')"
      (discard)="settled.push('discard')"
    />
  `,
})
class ThinkingHost {
  readonly thinking = signal(false);
  readonly possibilities = signal(false);
  readonly offer = signal(true);
  readonly hasThoughts = signal(false);
  readonly settled: string[] = [];
}

describe('PuzzleThinking', () => {
  let fixture: ComponentFixture<ThinkingHost>;
  const host = () => fixture.componentInstance;
  const element = () => fixture.nativeElement as HTMLElement;
  const toggle = async (name: 'thinking' | 'possibilities') => {
    element().querySelector<HTMLInputElement>(`puzzle-switch.${name} input`)!.click();
    await fixture.whenStable();
  };
  const buttons = () =>
    Array.from(element().querySelectorAll('button'), (b) => ({
      text: b.textContent!.trim(),
      disabled: b.disabled,
    }));

  beforeEach(async () => {
    fixture = TestBed.createComponent(ThinkingHost);
    await fixture.whenStable();
  });

  it('shows Possibilities only in games that have them', async () => {
    expect(element().querySelector('puzzle-switch.possibilities')?.textContent).toContain(
      'Possibilities',
    );
    host().offer.set(false);
    await fixture.whenStable();
    expect(element().querySelector('puzzle-switch.possibilities')).toBeNull();
    expect(element().querySelector('puzzle-switch.thinking')?.textContent).toContain('Thinking');
  });

  it('has at most one of the two switches on', async () => {
    await toggle('possibilities');
    expect([host().possibilities(), host().thinking()]).toEqual([true, false]);
    await toggle('thinking');
    expect([host().possibilities(), host().thinking()]).toEqual([false, true]);
    await toggle('possibilities');
    expect([host().possibilities(), host().thinking()]).toEqual([true, false]);
    await toggle('possibilities');
    expect([host().possibilities(), host().thinking()]).toEqual([false, false]);
  });

  it('shows Keep and Discard while thinking or while a hypothesis is left', async () => {
    expect(buttons()).toEqual([]);
    await toggle('thinking');
    expect(buttons()).toEqual([
      { text: 'Keep', disabled: true },
      { text: 'Discard', disabled: true },
    ]);
    host().hasThoughts.set(true);
    await toggle('thinking'); // off, with the hypothesis still on the board
    expect(buttons()).toEqual([
      { text: 'Keep', disabled: false },
      { text: 'Discard', disabled: false },
    ]);
  });

  it('keeps or discards the hypothesis', async () => {
    host().hasThoughts.set(true);
    await fixture.whenStable();
    element().querySelectorAll('button')[0].click();
    element().querySelectorAll('button')[1].click();
    expect(host().settled).toEqual(['keep', 'discard']);
  });
});
