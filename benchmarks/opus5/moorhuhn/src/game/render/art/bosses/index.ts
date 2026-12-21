import type { BossPainter } from '../contracts';
import { paintEisenbart } from './eisenbart';
import { paintLoopington } from './loopington';
import { paintMondmaske } from './mondmaske';

/** Dispatch a boss frame to its painter. */
export const paintBoss: BossPainter = (ctx, req) => {
  switch (req.id) {
    case 'eisenbart':
      paintEisenbart(ctx, req);
      return;
    case 'loopington':
      paintLoopington(ctx, req);
      return;
    case 'mondmaske':
      paintMondmaske(ctx, req);
      return;
  }
};
