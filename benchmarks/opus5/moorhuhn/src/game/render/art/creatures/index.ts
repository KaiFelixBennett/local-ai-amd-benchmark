/**
 * Creature painter dispatch. Every target type has its own painter module; they all share the
 * drawing kit in ./kit.ts so the style stays consistent.
 */
import type { CreaturePainter } from '../contracts';
import type { TargetTypeId } from '../../../types';
import { paintMoorflatterer } from './moorflatterer';
import { paintSchnellfeder } from './schnellfeder';
import { paintKorkenzieher } from './korkenzieher';
import { paintPanzerpelz } from './panzerpelz';
import { paintGoldschnabel } from './goldschnabel';
import { paintTaeuscher } from './taeuscher';
import { paintNebelfluesterer } from './nebelfluesterer';
import { paintSchwarmvogel } from './schwarmvogel';
import { paintKurvensegler } from './kurvensegler';
import { paintSturmvogel } from './sturmvogel';
import { paintSchilfhuepfer } from './schilfhuepfer';
import { paintKlippenmoewe } from './klippenmoewe';
import { paintIrrlichteule } from './irrlichteule';
import { paintBonusballon } from './bonusballon';

const PAINTERS: Record<TargetTypeId, CreaturePainter> = {
  moorflatterer: paintMoorflatterer,
  schnellfeder: paintSchnellfeder,
  korkenzieher: paintKorkenzieher,
  panzerpelz: paintPanzerpelz,
  goldschnabel: paintGoldschnabel,
  taeuscher: paintTaeuscher,
  nebelfluesterer: paintNebelfluesterer,
  schwarmvogel: paintSchwarmvogel,
  kurvensegler: paintKurvensegler,
  sturmvogel: paintSturmvogel,
  schilfhuepfer: paintSchilfhuepfer,
  klippenmoewe: paintKlippenmoewe,
  irrlichteule: paintIrrlichteule,
  bonusballon: paintBonusballon,
};

/** Paint one creature frame; (0,0) is the cell centre, facing right. */
export const paintCreature: CreaturePainter = (ctx, req) => {
  ctx.save();
  PAINTERS[req.id](ctx, req);
  ctx.restore();
};
