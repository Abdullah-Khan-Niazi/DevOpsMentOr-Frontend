import { Navigate, generatePath, useParams } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';

/** `/professor/classes/:classId/progress` was a second copy of the class Progress tab. */
export function ClassProgressRedirect() {
  const { classId = '' } = useParams<{ classId: string }>();
  return (
    <Navigate to={`${generatePath(ROUTES.ORG_CLASS_DETAIL, { classId })}?tab=progress`} replace />
  );
}
