import ChallengeBoard from '@/components/ChallengeBoard';
import GroupBoard from '@/components/GroupBoard';
import SocialLeaderboard from '@/components/SocialLeaderboard';
import type { RetentionState } from '@/lib/retention';
import type { ActivityLog, ExerciseLog, WorkoutLogEntry } from '@/types';

type Props = {
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  retention: RetentionState;
};

/**
 * Community tab: live groups, physique challenges and the local friends
 * board, moved out of the Progress tab so they have their own room.
 * Progress keeps the weekly summary, challenges and the overview /
 * strength / metrics sections. Nothing about groups logic, privacy or
 * sync changes — this is a move only.
 */
export default function CommunityTab(props: Props) {
  return (
    <div className="animate-fade-up space-y-4">
      <div>
        <h1 className="text-3xl font-extrabold text-white">קהילה</h1>
        <p className="mt-2 text-stone-400">
          קבוצות חיות עם חברים, אתגרי גוף עם תמונות לפני/אחרי, ולוח החברים המקומי שלך — הכל במקום אחד.
        </p>
      </div>
      <GroupBoard {...props} />
      <ChallengeBoard />
      <SocialLeaderboard {...props} />
    </div>
  );
}
