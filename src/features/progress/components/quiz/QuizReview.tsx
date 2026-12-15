import type { LearnerQuizQuestionDto, QuizReviewDto } from '@/features/progress/types';
import { Icon } from '@/shared/components/Icon';
import { Markdown } from '@/shared/components/Markdown';
import { AnswerLines } from './AnswerLines';
import { BucketsResponse } from './BucketSortResponse';
import {
  correctLines,
  labelsFor,
  placementsFromResponse,
  yourResponseLines,
} from './quizAnswerLines';

export interface QuizReviewProps {
  review: QuizReviewDto;
  /**
   * Questions of the reviewed attempt (`useAttempt(review.attemptId)`): the review DTO carries
   * answer ids only, so option texts and bucket labels are looked up here. Without them an id
   * reads as "Answer <id>".
   */
  questions?: ReadonlyArray<LearnerQuizQuestionDto>;
}

/** Review of a completed attempt, passed or failed: per question, the learner's response next to the correct one. */
export function QuizReview({ review, questions }: QuizReviewProps) {
  const correctCount = review.questions.filter((question) => question.isCorrect).length;
  const byId = new Map(questions?.map((question) => [question.questionId, question]));

  return (
    <section className="flex flex-col gap-6">
      <p className="text-sm tabular-nums text-text-secondary">
        {correctCount} of {review.questions.length} correct
      </p>
      <ol className="enter-stagger flex max-w-4xl flex-col gap-8">
        {review.questions.map((question) => {
          const meta = byId.get(question.questionId);
          const labels = labelsFor(meta);
          // A bucket sort shows the learner's buckets, every card marked right or wrong.
          const placements =
            meta?.questionType === 'bucket_sort'
              ? placementsFromResponse(question.yourResponse)
              : null;
          return (
            <li key={question.questionId} className="flex flex-col gap-3">
              <div className="flex items-start gap-2">
                <Icon
                  name={question.isCorrect ? 'check-circle' : 'x-circle'}
                  size={20}
                  className={
                    question.isCorrect
                      ? 'text-check-success [--accent-icon:var(--accent-success)]'
                      : 'text-signal [--accent-icon:var(--accent-signal)]'
                  }
                />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <p className="text-sm font-semibold text-card-foreground">
                    Question {question.position}
                  </p>
                  <Markdown variant="compact">{question.questionText}</Markdown>
                </div>
              </div>
              <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 pl-7 text-sm">
                <dt className="text-text-tertiary">Your answer</dt>
                <dd className="text-card-foreground">
                  {meta && placements ? (
                    <BucketsResponse
                      variant="board"
                      question={meta}
                      value={{ kind: 'buckets', placements }}
                      onChange={() => undefined}
                      disabled
                      outcome={question.isCorrect ? 'correct' : 'incorrect'}
                      correct={question.correct}
                    />
                  ) : (
                    <AnswerLines lines={yourResponseLines(question.yourResponse, labels)} />
                  )}
                </dd>
                <dt className="text-text-tertiary">Correct answer</dt>
                <dd className="text-card-foreground">
                  <AnswerLines lines={correctLines(question.correct, labels)} />
                </dd>
              </dl>
              {question.explanation ? (
                <div className="pl-7">
                  <Markdown variant="compact">{question.explanation}</Markdown>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
