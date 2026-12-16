import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBatcher } from './batcher';

describe('createBatcher', () => {
  afterEach(() => vi.useRealTimers());

  it('sends the first tap right away and groups the rest per interval', () => {
    vi.useFakeTimers();
    const send = vi.fn();
    const b = createBatcher(send, 1000);
    b.push('👏');
    b.push('🔥');
    b.push('❤️');
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenLastCalledWith(['👏']);
    vi.advanceTimersByTime(1000);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenLastCalledWith(['🔥', '❤️']);
    vi.advanceTimersByTime(5000);
    expect(send).toHaveBeenCalledTimes(2);
    b.push('🎉');
    expect(send).toHaveBeenLastCalledWith(['🎉']);
  });

  it('flush sends what is pending now', () => {
    vi.useFakeTimers();
    const send = vi.fn();
    const b = createBatcher(send, 1000);
    b.push('👏');
    b.push('🔥');
    b.flush();
    expect(send).toHaveBeenLastCalledWith(['🔥']);
  });
});
