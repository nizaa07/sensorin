import { describe, expect, it } from 'vitest';
import { mapRotatedBboxToOriginal } from '@/src/engine/vision/orientation';

describe('mapRotatedBboxToOriginal', () => {
  it('returns box unchanged for 0 degrees', () => {
    const box = { x0: 10, y0: 20, x1: 50, y1: 40 };
    expect(mapRotatedBboxToOriginal(box, 0, 200, 100)).toEqual(box);
  });

  it('maps 180-degree rotated box back to original coordinates', () => {
    const box = { x0: 150, y0: 60, x1: 190, y1: 80 };
    expect(mapRotatedBboxToOriginal(box, 180, 200, 100)).toEqual({
      x0: 10,
      y0: 20,
      x1: 50,
      y1: 40,
    });
  });

  it('maps 90-degree clockwise rotated box back to original coordinates', () => {
    // Original 200x100, top-left [0,0]..[10,10] -> rotated 100x200 at [90,0]..[100,10]
    const box = { x0: 90, y0: 0, x1: 100, y1: 10 };
    expect(mapRotatedBboxToOriginal(box, 90, 200, 100)).toEqual({
      x0: 0,
      y0: 0,
      x1: 10,
      y1: 10,
    });
  });

  it('maps 270-degree clockwise rotated box back to original coordinates', () => {
    // Original 200x100, top-left [0,0]..[10,10] -> rotated 100x200 at [0,190]..[10,200]
    const box = { x0: 0, y0: 190, x1: 10, y1: 200 };
    expect(mapRotatedBboxToOriginal(box, 270, 200, 100)).toEqual({
      x0: 0,
      y0: 0,
      x1: 10,
      y1: 10,
    });
  });
});
