import { bodyBoneJobs, bodyBones, bodyOrganJobs, bodyOrgans } from './body';
import type { Topic } from './types';

/** The Science topics: the human body first. They are picked on the Topics page only (no My Level path). */
export const SCIENCE_TOPICS: Topic[] = [bodyOrgans, bodyOrganJobs, bodyBones, bodyBoneJobs];
