import {
  baseballBaserunning,
  baseballDefense,
  baseballHitting,
  baseballPositions,
  baseballRules,
} from './baseball';
import type { Topic } from './types';

/** The Sports topics: Baseball first. They are picked on the Topics page only (no My Level path). */
export const SPORTS_TOPICS: Topic[] = [
  baseballPositions,
  baseballRules,
  baseballDefense,
  baseballBaserunning,
  baseballHitting,
];
