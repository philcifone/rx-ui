import { describe, expect, it } from 'vitest';
import { dragged, settle, tapped } from './pane';

describe('the pane', () => {
  it('follows the finger, and stops short of the top', () => {
    expect(dragged(52, 80, 800)).toBe(62);
    expect(dragged(52, -80, 800)).toBe(42);
    expect(dragged(52, -700, 800)).toBe(12);
    expect(dragged(52, 700, 800)).toBe(100);
  });

  it('settles in the nearest place', () => {
    expect(settle('normal', 25, -216)).toBe('expanded');
    expect(settle('normal', 90, 304)).toBe('down');
    expect(settle('expanded', 95, 584)).toBe('down');
    expect(settle('down', 60, -320)).toBe('normal');
  });

  it('goes one place on for a short swipe, back for less', () => {
    expect(settle('normal', 57, 40)).toBe('down');
    expect(settle('normal', 47, -40)).toBe('expanded');
    expect(settle('normal', 54, 16)).toBe('normal');
    // Nowhere further to go.
    expect(settle('expanded', 14, -64)).toBe('expanded');
    expect(settle('down', 100, 60)).toBe('down');
  });

  it('takes an app\'s own shares', () => {
    const own = { expanded: 30, normal: 56, down: 100 };
    expect(settle('normal', 42, -112, own)).toBe('expanded');
    expect(settle('down', 77, -184, own)).toBe('normal');
  });

  it('expands, shrinks and comes back at a tap', () => {
    expect(tapped('normal')).toBe('expanded');
    expect(tapped('expanded')).toBe('normal');
    expect(tapped('down')).toBe('normal');
  });
});
