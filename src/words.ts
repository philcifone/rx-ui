// What an app calls a line of its recipe: photoRx has steps, glitchRx jams.
// The shared components take the word rather than knowing the apps.

export interface Noun {
  one: string;
  many: string;
}

export const STEPS: Noun = { one: 'step', many: 'steps' };

/** "1 step", "3 steps". */
export const count = (n: number, noun: Noun): string => `${n} ${n === 1 ? noun.one : noun.many}`;
