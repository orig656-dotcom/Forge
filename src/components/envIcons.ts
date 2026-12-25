import { Building2, Dumbbell, Footprints, Mountain, PersonStanding, Swords, Trees } from 'lucide-react';
import type { TrainingEnv } from '@/types';

export const ENV_ICONS: Record<TrainingEnv, typeof Dumbbell> = {
  gym: Building2,
  calisthenics: PersonStanding,
  home_dumbbells: Dumbbell,
  park: Trees,
  running: Footprints,
  field: Mountain,
  combat: Swords,
};
