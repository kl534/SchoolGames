import { BONES } from './bones';
import { BONE_JOB_ROWS } from './bone-jobs';
import { ORGANS } from './organs';
import { ORGAN_JOB_ROWS } from './organ-jobs';
import { jobTopic, nameTopic } from './rows';

export type { JobRow, NameRow } from './rows';
export { jobTopic, nameTopic } from './rows';

export const bodyOrgans = nameTopic(
  {
    id: 'body-organs',
    title: 'Organs: name them',
    subject: 'Science',
    description: 'Name the part that lights up inside the body.',
  },
  'organs',
  { prompt: 'What is this part?', spoken: 'What is this part of the body?' },
  ORGANS,
);

export const bodyOrganJobs = jobTopic(
  {
    id: 'body-organ-jobs',
    title: 'Organs: what they do',
    subject: 'Science',
    description: 'Which organ does which job.',
  },
  'organs',
  ORGAN_JOB_ROWS,
);

export const bodyBones = nameTopic(
  {
    id: 'body-bones',
    title: 'Bones: name them',
    subject: 'Science',
    description: 'Name the bone that lights up, by its real name.',
  },
  'bones',
  { prompt: 'Which bone is this?', spoken: 'Which bone is this?' },
  BONES,
);

export const bodyBoneJobs = jobTopic(
  {
    id: 'body-bone-jobs',
    title: 'Bones: what they do',
    subject: 'Science',
    description: 'Which bone does which job.',
  },
  'bones',
  BONE_JOB_ROWS,
);
