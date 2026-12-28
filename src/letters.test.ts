import { describe, expect, it } from 'vitest';
import { Letters, type Drawn, type Text } from './letters';

const text = (more: Partial<Text> = {}): Text => ({ words: 'Hi', font: 'anton', size: 0.1, at: [0.2, 0.3], width: 0.5, ...more });
const wait = () => new Promise((r) => setTimeout(r));

/** Letters whose server answers when told to. */
function server() {
  const asks: { texts: Text[]; answer: () => void }[] = [];
  const letters = new Letters();
  letters.from({
    fonts: async () => [],
    draw: (texts) => new Promise<Drawn[]>((done) => asks.push({ texts, answer: () => done(texts.map((t) => ({ sketch: { path: `${t.words} ${t.size}`, width: 1, height: 1 }, missing: '' }))) })),
  });
  return { letters, asks };
}

describe('letters', () => {
  it('stay while a new size is on its way, on the side they are set to', async () => {
    const { letters, asks } = server();
    expect(letters.near(text())).toBeNull();
    await wait();
    asks[0].answer();
    await wait();
    expect(letters.near(text())).toMatchObject({ path: 'Hi 0.1', dx: 0 });
    // Twice the size: the box is 2.5 ems wide now, and not 5.
    const left = letters.near(text({ size: 0.2 }))!;
    expect(left.path).toBe('Hi 0.1');
    expect(left.dx).toBeCloseTo(0);
    letters.near(text({ align: 'center' }));
    await wait();
    asks[1].answer();
    await wait();
    asks[2]?.answer();
    await wait();
    letters.near(text({ align: 'center' }));
    expect(letters.near(text({ align: 'center', size: 0.25 }))?.dx).toBeCloseTo(-1.5);
  });

  it('stay while words are typed', async () => {
    const { letters, asks } = server();
    letters.near(text());
    await wait();
    asks[0].answer();
    await wait();
    letters.near(text());
    expect(letters.near(text({ words: 'His' }))?.path).toBe('Hi 0.1');
    expect(letters.near(text({ words: 'His', at: [0, 0] }))).toBeNull();
  });

  it('are asked for one request at a time', async () => {
    const { letters, asks } = server();
    letters.of(text());
    await wait();
    letters.of(text({ size: 0.2 }));
    await wait();
    letters.of(text({ size: 0.3 }));
    await wait();
    expect(asks.length).toBe(1);
    asks[0].answer();
    await wait();
    expect(asks[1].texts.map((t) => t.size)).toEqual([0.2, 0.3]);
  });
});
