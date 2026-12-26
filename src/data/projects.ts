import { Misc, Projects } from '../interfaces';
import { type ProtectedProjectId } from './projectCatalog';
import aCupOfPC from './a-cup-of-pc.json';
import autoUnfollow from './auto-unfollow.json';
import candleChair from './candle-chair.json';
import deepsense from './deepsense';
import duplo from './duplo.json';
import luggageplus from './luggageplus.json';
import magprint from './magprint.json';
import oAssist from './o-assist';
import remoteControlRedesign from './remote-control-redesign.json';
import searchingBall from './searching-ball.json';

export const projects: Omit<Projects, ProtectedProjectId> = {
  'remote-control-redesign': remoteControlRedesign,
  luggageplus,
  'o-assist': oAssist,
  deepsense,
  'candle-chair': candleChair,
  magprint,
  duplo,
  'searching-ball': searchingBall
};

export const misc: Omit<Misc, ProtectedProjectId> = {
  'auto-unfollow': autoUnfollow,
  'a-cup-of-pc': aCupOfPC
};

export default {
  ...projects,
  ...misc
};
