import { type Project } from '../interfaces';
import UnderConstruction from '../components/shared/UnderConstruction';
import { projects, type ProtectedProjectId } from './projectCatalog';

// Only content approved for public display belongs here. Full protected content
// will be fetched from the content service after authentication.
export const protectedPreviews: Record<ProtectedProjectId, Project> = {
  rebalance: {
    ...projects.rebalance,
    year: 2022,
    duration: '8 Months',
    note: '',
    details: [[{
      file: 'details-component',
      format: 'component',
      component: UnderConstruction
    }]]
  }
};
