import type { NameRow } from './rows';

export const ORGANS: NameRow[] = [
  {
    part: 'brain',
    name: 'Brain',
    job: 'It does your thinking and tells your body what to do.',
    near: ['trachea', 'esophagus'],
  },
  {
    part: 'heart',
    name: 'Heart',
    job: 'It pumps blood around your whole body.',
    near: ['lungs', 'diaphragm'],
  },
  {
    part: 'lungs',
    name: 'Lungs',
    plural: true,
    job: 'They fill with air when you breathe in.',
    near: ['heart', 'trachea', 'diaphragm'],
  },
  {
    part: 'stomach',
    name: 'Stomach',
    job: 'It mixes your food with juices to break it down.',
    near: ['liver', 'spleen', 'pancreas'],
  },
  {
    part: 'liver',
    name: 'Liver',
    job: 'It cleans your blood and helps you digest fat.',
    near: ['stomach', 'spleen', 'diaphragm'],
  },
  {
    part: 'kidneys',
    name: 'Kidneys',
    plural: true,
    job: 'They clean your blood and make urine.',
    near: ['spleen', 'pancreas', 'liver'],
  },
  {
    part: 'small-intestine',
    name: 'Small intestine',
    job: 'It takes the nutrients out of your food.',
    near: ['large-intestine'],
  },
  {
    part: 'large-intestine',
    name: 'Large intestine',
    job: 'It takes the water out of leftover food.',
    near: ['small-intestine'],
  },
  {
    part: 'bladder',
    name: 'Bladder',
    job: 'It stores urine until you go to the bathroom.',
    near: ['kidneys', 'large-intestine'],
  },
  {
    part: 'trachea',
    name: 'Trachea',
    everyday: 'windpipe',
    job: 'It carries air down to your lungs.',
    near: ['esophagus', 'lungs'],
  },
  {
    part: 'esophagus',
    name: 'Esophagus',
    everyday: 'food pipe',
    job: 'It carries food down to your stomach.',
    near: ['trachea', 'stomach'],
  },
  {
    part: 'diaphragm',
    name: 'Diaphragm',
    job: 'It is a muscle that pulls down to help you breathe in.',
    near: ['lungs', 'liver'],
  },
  {
    part: 'pancreas',
    name: 'Pancreas',
    job: 'It helps your body use sugar and digest food.',
    near: ['stomach', 'spleen'],
  },
  {
    part: 'spleen',
    name: 'Spleen',
    job: 'It filters your blood and helps fight germs.',
    near: ['stomach', 'kidneys', 'pancreas'],
  },
];
