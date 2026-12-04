import { generateShowingProgress, generating } from './generating';

describe('generateShowingProgress', () => {
  it('makes a fast puzzle at once, without the spinner', () => {
    let made = false;
    generateShowingProgress(false, () => (made = true));
    expect(made).toBe(true);
    expect(generating()).toBe(false);
  });

  it('shows the spinner first for a slow puzzle, and makes it once that is on screen', async () => {
    let made = false;
    generateShowingProgress(true, () => (made = true));
    expect(made).toBe(false);
    expect(generating()).toBe(true);
    await new Promise<void>((resolve) => {
      const check = () => (made ? resolve() : requestAnimationFrame(check));
      requestAnimationFrame(check);
    });
    expect(generating()).toBe(false);
  });

  it('hides the spinner even if making the puzzle fails', async () => {
    const errors: unknown[] = [];
    const original = globalThis.requestAnimationFrame;
    // Run the frames' callbacks here, to catch the error.
    globalThis.requestAnimationFrame = (run: FrameRequestCallback) => {
      try {
        run(0);
      } catch (error) {
        errors.push(error);
      }
      return 0;
    };
    try {
      generateShowingProgress(true, () => {
        throw new Error('broken');
      });
    } finally {
      globalThis.requestAnimationFrame = original;
    }
    expect(errors).toHaveLength(1);
    expect(generating()).toBe(false);
  });
});
