import type { Pose } from '@/types';

const FRONT_BACK =
  'M44 33 L56 33 L58 39 L72 43 L80 71 L85 101 L78 102 L72 76 L68 62 L66 101 L64 191 L54 191 L51 114 L49 114 L46 191 L36 191 L34 101 L32 62 L28 76 L22 102 L15 101 L20 71 L28 43 L42 39 Z';
const SIDE =
  'M46 33 L55 33 L57 39 L61 45 L63 72 L61 102 L59 191 L48 191 L45 112 L41 102 L40 72 L42 45 L44 39 Z';

type Props = {
  pose: Pose;
  className?: string;
};

export default function PoseGuide({ pose, className = '' }: Props) {
  const side = pose === 'side';
  return (
    <svg viewBox="0 0 100 200" className={className} aria-hidden="true">
      <circle
        cx={side ? 51 : 50}
        cy={20}
        r={11}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeDasharray="3 2.5"
        strokeLinecap="round"
      />
      <path
        d={side ? SIDE : FRONT_BACK}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeDasharray="3 2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {side && <path d="M57 22 L61 23" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" />}
    </svg>
  );
}
