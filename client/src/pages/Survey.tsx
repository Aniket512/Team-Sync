import { useEffect, useState } from "react";
import SurveyCard from "../components/Surveys/SurveyCard";
import CreateSurvey from "../components/Surveys/CreateSurvey";
import { getSurveys } from "../api/urls";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { setSurveys } from "../redux/slices/surveySlice";
import { useParams } from "react-router-dom";
import { cachedGet, peekCache } from "../api/cache";
import { ListSkeleton } from "../components/ui/PageLoader";
import { SurveyProps } from "../utils/types";

export default function Survey() {
  const { surveys, surveysProjectId } = useAppSelector((state) => state.surveys);
  const dispatch = useAppDispatch();
  const { projectId } = useParams();
  const cached = projectId
    ? peekCache<SurveyProps[]>(getSurveys(projectId))
    : undefined;
  const [loading, setLoading] = useState(
    !(surveysProjectId === projectId || cached)
  );

  const visibleSurveys =
    surveysProjectId === projectId ? surveys : cached || [];

  useEffect(() => {
    if (!projectId) {
      return;
    }

    const url = getSurveys(projectId);
    const fromCache = peekCache<SurveyProps[]>(url);
    if (fromCache) {
      dispatch(setSurveys({ projectId, surveys: fromCache }));
      setLoading(false);
    } else if (surveysProjectId !== projectId) {
      setLoading(true);
    }

    let cancelled = false;
    cachedGet<SurveyProps[]>(url)
      .then((data) => {
        if (cancelled) return;
        dispatch(setSurveys({ projectId, surveys: data || [] }));
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, projectId]);

  return (
    <div className="flex min-h-full flex-col p-4 md:p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Surveys</h2>
          <CreateSurvey />
        </div>
        {loading && visibleSurveys.length === 0 ? (
          <ListSkeleton rows={3} />
        ) : visibleSurveys.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {visibleSurveys.map((survey) => (
              <SurveyCard key={survey._id} survey={survey} />
            ))}
          </div>
        ) : (
          <div className="text-sm text-default-500">
            The team hasn&apos;t conducted any surveys. Start the first one!
          </div>
        )}
      </div>
    </div>
  );
}
