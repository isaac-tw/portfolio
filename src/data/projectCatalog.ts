import { type Misc, type Projects, type ProjectSummary } from '../interfaces';

// Public listing data only. Access is enforced by the content service once connected.
// Keep private content and asset imports out of this catalog.

export const projects = {
  rebalance: {
    id: 'rebalance',
    name: 'ReBalance',
    subtitle: 'Have/Give a massage anywhere (UI/UX)',
    access: 'protected'
  },
  'remote-control-redesign': {
    id: 'remote-control-redesign',
    name: 'Remote Control Redesign',
    subtitle: 'UX Exercise',
    access: 'public'
  },
  luggageplus: {
    id: 'luggageplus',
    name: 'Luggage+',
    subtitle: 'A Smart Travel App',
    access: 'public'
  },
  'o-assist': {
    id: 'o-assist',
    name: 'o-assist',
    subtitle: 'Your Olfactory Assistant',
    access: 'public'
  },
  deepsense: {
    id: 'deepsense',
    name: 'DeepSense',
    subtitle: 'An alternative for Yield Estimation',
    access: 'public'
  },
  'candle-chair': {
    id: 'candle-chair',
    name: 'Candle Chair',
    subtitle: 'The Chair of Time',
    access: 'public'
  },
  magprint: {
    id: 'magprint',
    name: 'MagPrint',
    subtitle: 'Magnetic Printer Gizmo',
    access: 'public'
  },
  duplo: {
    id: 'duplo',
    name: 'Usability Problems of LEGO Duplo',
    subtitle: 'When LEGO Meets AR',
    access: 'public'
  },
  'searching-ball': {
    id: 'searching-ball',
    name: 'Searching Ball',
    subtitle: 'When Smartphone Meets Robot Vacuum',
    access: 'public'
  }
} satisfies Record<keyof Projects, ProjectSummary>;

export const misc = {
  'auto-unfollow': {
    id: 'auto-unfollow',
    name: 'AutoUnfollow',
    subtitle: 'A Chrome Extension',
    access: 'public'
  },
  'a-cup-of-pc': {
    id: 'a-cup-of-pc',
    name: 'A Cup of PC',
    subtitle: 'Handcrafted PC Case',
    access: 'public'
  }
} satisfies Record<keyof Misc, ProjectSummary>;

type ProjectCatalog = typeof projects & typeof misc;

export type ProtectedProjectId = {
  [Id in keyof ProjectCatalog]: ProjectCatalog[Id]['access'] extends 'protected'
    ? Id
    : never;
}[keyof ProjectCatalog];
