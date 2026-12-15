import { useMemo, useState, type FormEvent } from 'react';
import {
  Button,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Markdown,
  NotionPage,
  NotionTitle,
  Pagination,
  SearchInput,
  Select,
  Switch,
  Tree,
  TreeItem,
  TreeSkeleton,
  InlineAlert,
  Truncate,
} from '@/shared/components';
import { formatDuration, pluralize } from '@/shared/utils';
import { ItemKindIcon } from '@/features/curriculum/components/learn/ItemKindIcon';
import {
  useLearnCourseModules,
  useLearnCourses,
  useLearnLesson,
  useLearnModuleItems,
} from '@/features/curriculum/hooks';
import type { LearnerCourseDto, ModuleDto, ModuleItemDto } from '@/features/curriculum/types';
import { useClassAssignments, useCreateAssignment } from '../hooks/useAssignments';
import { useOrgClasses } from '../hooks';
import { OrgCurriculumPageSkeleton } from './OrgCurriculumPageSkeleton';

const noop = () => undefined;
const PAGE_SIZE = 10;

/** What the read-only preview drawer shows. It never leaves the org shell. */
type PreviewTarget =
  | { kind: 'course'; course: LearnerCourseDto }
  | { kind: 'module'; module: ModuleDto }
  | { kind: 'lesson'; itemId: number; title: string };

/** Kind specific meta: lab step count, quiz questions with passing score, lesson minutes. */
function itemMeta(item: ModuleItemDto): string {
  const parts: string[] = [];
  if (item.kind === 'lab' && item.lab) {
    parts.push(pluralize(item.lab.stepCount, 'step', 'steps'));
  }
  if (item.kind === 'quiz' && item.quiz) {
    parts.push(pluralize(item.quiz.questionCount, 'question', 'questions'));
    parts.push(`Pass ${item.quiz.passingScore}%`);
  }
  if (item.kind === 'lesson') {
    const duration = formatDuration({ seconds: item.videoDurationSeconds ?? 0 });
    if (duration) parts.push(duration);
  }
  return parts.join(', ');
}

interface ItemNodeProps {
  item: ModuleItemDto;
  onPreview: (target: PreviewTarget) => void;
}

function ItemNode({ item, onPreview }: ItemNodeProps) {
  const meta = itemMeta(item);

  return (
    <TreeItem
      id={`org-curriculum-item-${item.itemId}`}
      level={3}
      label={
        <span className="flex min-w-0 items-center gap-2">
          <ItemKindIcon kind={item.kind} contentType={item.contentType} size={18} />
          <Truncate>{item.title}</Truncate>
        </span>
      }
      meta={meta || undefined}
      expandable={false}
      open={false}
      onToggle={noop}
      actions={
        item.kind === 'lesson' ? (
          <IconButton
            icon="visibility"
            label={`Preview ${item.title}`}
            size="sm"
            onClick={() => onPreview({ kind: 'lesson', itemId: item.itemId, title: item.title })}
          />
        ) : undefined
      }
    />
  );
}

interface ModuleNodeProps {
  module: ModuleDto;
  onPreview: (target: PreviewTarget) => void;
}

/** One module row; its items load the first time it is expanded. */
function ModuleNode({ module, onPreview }: ModuleNodeProps) {
  const [open, setOpen] = useState(false);
  const items = useLearnModuleItems(module.moduleId, open);
  const sortedItems = [...(items.data ?? [])].sort((a, b) => a.position - b.position);
  const minutes = formatDuration({ minutes: module.estimatedMinutes });

  return (
    <TreeItem
      id={`org-curriculum-module-${module.moduleId}`}
      level={2}
      label={module.title}
      toggleLabel={module.title}
      meta={minutes || undefined}
      icon="module"
      expandable
      open={open}
      onToggle={() => setOpen((value) => !value)}
      loading={open && items.isPending}
      error={open && items.isError ? items.error : undefined}
      onRetry={() => void items.refetch()}
      actions={
        <IconButton
          icon="visibility"
          label={`Preview ${module.title}`}
          size="sm"
          onClick={() => onPreview({ kind: 'module', module })}
        />
      }
    >
      {sortedItems.map((item) => (
        <ItemNode key={item.itemId} item={item} onPreview={onPreview} />
      ))}
    </TreeItem>
  );
}

interface CourseNodeProps {
  course: LearnerCourseDto;
  onPreview: (target: PreviewTarget) => void;
  onAssign: (course: LearnerCourseDto) => void;
}

/** One course row; its modules load the first time it is expanded. */
function CourseNode({ course, onPreview, onAssign }: CourseNodeProps) {
  const [open, setOpen] = useState(false);
  const modules = useLearnCourseModules(course.courseId, open);
  const counts = `${pluralize(course.moduleCount, 'module', 'modules')}, ${pluralize(course.itemCount, 'item', 'items')}`;

  return (
    <TreeItem
      id={`org-curriculum-course-${course.courseId}`}
      level={1}
      label={
        // The title takes the row width and wraps; below sm the counts sit under it instead of beside it.
        <span className="flex min-w-0 flex-col">
          <span className="whitespace-normal [overflow-wrap:anywhere] sm:truncate">
            {course.title}
          </span>
          <span className="text-xs font-normal text-muted sm:hidden">{counts}</span>
        </span>
      }
      toggleLabel={course.title}
      meta={<span className="hidden sm:inline">{counts}</span>}
      icon="course"
      expandable
      open={open}
      onToggle={() => setOpen((value) => !value)}
      loading={open && modules.isPending}
      error={open && modules.isError ? modules.error : undefined}
      onRetry={() => void modules.refetch()}
      actions={
        <>
          <IconButton
            icon="visibility"
            label={`Preview ${course.title}`}
            size="sm"
            onClick={() => onPreview({ kind: 'course', course })}
          />
          <Button
            size="sm"
            variant="secondary"
            className="hidden sm:inline-flex"
            onClick={() => onAssign(course)}
          >
            Assign to class
          </Button>
          <IconButton
            icon="classes"
            label={`Assign ${course.title} to a class`}
            size="sm"
            className="sm:hidden"
            onClick={() => onAssign(course)}
          />
        </>
      }
    >
      {(modules.data ?? []).map((module) => (
        <ModuleNode key={module.moduleId} module={module} onPreview={onPreview} />
      ))}
    </TreeItem>
  );
}

/** Read-only content of the preview drawer, by target kind. */
function PreviewBody({ target }: { target: PreviewTarget }) {
  const course = target.kind === 'course' ? target.course : null;
  const module = target.kind === 'module' ? target.module : null;
  const modules = useLearnCourseModules(course?.courseId ?? null, course !== null);
  const items = useLearnModuleItems(module?.moduleId ?? null, module !== null);
  const lesson = useLearnLesson(target.kind === 'lesson' ? target.itemId : 0, {
    enabled: target.kind === 'lesson',
  });

  if (course) {
    return (
      <div className="flex flex-col gap-6">
        {course.description ? <Markdown variant="compact">{course.description}</Markdown> : null}
        <p className="tnum text-sm text-muted">
          {pluralize(course.moduleCount, 'module', 'modules')},{' '}
          {pluralize(course.itemCount, 'item', 'items')}
        </p>
        {modules.isPending ? (
          <TreeSkeleton rows={3} depth={0} />
        ) : modules.isError ? (
          <ErrorState compact error={modules.error} onRetry={() => void modules.refetch()} />
        ) : (
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {(modules.data ?? []).map((item) => (
              <li key={item.moduleId} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="ugc min-w-0 text-card-foreground">{item.title}</span>
                <span className="tnum shrink-0 text-muted">
                  {formatDuration({ minutes: item.estimatedMinutes })}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    );
  }

  if (module) {
    const sorted = [...(items.data ?? [])].sort((a, b) => a.position - b.position);
    return (
      <div className="flex flex-col gap-6">
        {module.description ? <Markdown variant="compact">{module.description}</Markdown> : null}
        {items.isPending ? (
          <TreeSkeleton rows={3} depth={0} />
        ) : items.isError ? (
          <ErrorState compact error={items.error} onRetry={() => void items.refetch()} />
        ) : (
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {sorted.map((item) => (
              <li key={item.itemId} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-card-foreground">
                  <ItemKindIcon kind={item.kind} contentType={item.contentType} size={18} />
                  <span className="ugc min-w-0">{item.title}</span>
                </span>
                <span className="tnum shrink-0 text-muted">{itemMeta(item)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    );
  }

  if (lesson.isPending) return <TreeSkeleton rows={4} depth={0} />;
  if (lesson.isError) {
    return <ErrorState compact error={lesson.error} onRetry={() => void lesson.refetch()} />;
  }
  const data = lesson.data;
  return data.content ? (
    <Markdown>{data.content}</Markdown>
  ) : (
    <p className="text-sm text-muted">
      {data.videoUrl ? 'This is a video lesson with no written content.' : 'No content yet.'}
    </p>
  );
}

function previewTitle(target: PreviewTarget): string {
  if (target.kind === 'course') return target.course.title;
  if (target.kind === 'module') return target.module.title;
  return target.title;
}

interface AssignDraft {
  course: LearnerCourseDto;
  classId: string;
  dueDate: string;
  isRequired: boolean;
}

const FORM_ID = 'org-curriculum-assign-form';

/**
 * Read-only curriculum for org staff. Courses, modules and items load lazily from the
 * learner outline reads (premium outlines are listed). The only write is assigning a
 * course to a class, through the shared Drawer.
 */
export function OrgCurriculumPage() {
  const courses = useLearnCourses();
  const classes = useOrgClasses({ pageSize: 100 });

  const [assignOpen, setAssignOpen] = useState(false);
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<AssignDraft | null>(null);

  const createAssignment = useCreateAssignment(draft?.classId ?? '');
  const assignments = useClassAssignments(draft?.classId ?? '', Boolean(draft?.classId));

  const classOptions = (classes.data?.data ?? []).map((item) => ({
    value: String(item.classId),
    label: item.className,
  }));

  function openAssign(course: LearnerCourseDto) {
    setDraft({ course, classId: '', dueDate: '', isRequired: true });
    setAssignOpen(true);
  }

  function handleAssign(event: FormEvent) {
    event.preventDefault();
    if (!draft || !draft.classId) return;
    createAssignment.mutate(
      {
        courseId: draft.course.courseId,
        dueDate: draft.dueDate ? new Date(draft.dueDate).toISOString() : null,
        isMandatory: draft.isRequired,
        courseTitle: draft.course.title,
        courseSlug: draft.course.slug,
      },
      {
        onSuccess: () => {
          setDraft((current) => (current ? { ...current, dueDate: '' } : current));
        },
      },
    );
  }

  const needle = search.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      (courses.data ?? []).filter(
        (course) => !needle || course.title.toLowerCase().includes(needle),
      ),
    [courses.data, needle],
  );

  if (courses.isPending) {
    return <OrgCurriculumPageSkeleton />;
  }

  if (courses.isError) {
    return (
      <NotionPage>
        <NotionTitle icon="curriculum" title="Curriculum" />
        <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
      </NotionPage>
    );
  }

  const list = courses.data ?? [];
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <NotionPage>
      <NotionTitle icon="curriculum" title="Curriculum" />

      <DataToolbar>
        <SearchInput
          label="Search courses"
          size="sm"
          className="min-w-0 flex-1 basis-56"
          value={search}
          onValueChange={(next) => {
            setSearch(next);
            setPage(1);
          }}
        />
      </DataToolbar>

      {list.length === 0 ? (
        <EmptyState icon="course" title="No published courses yet" />
      ) : filtered.length === 0 ? (
        <EmptyState icon="course" title="No matching courses" />
      ) : (
        <div>
          <Tree ariaLabel="Curriculum">
            {paged.map((course) => (
              <CourseNode
                key={course.courseId}
                course={course}
                onPreview={setPreview}
                onAssign={openAssign}
              />
            ))}
          </Tree>
          <Pagination
            page={currentPage}
            pageSize={PAGE_SIZE}
            total={filtered.length}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </div>
      )}

      <Drawer
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview ? `Preview: ${previewTitle(preview)}` : 'Preview'}
        size="lg"
      >
        {preview ? <PreviewBody target={preview} /> : null}
      </Drawer>

      <Drawer
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign to class"
        size="md"
        busy={createAssignment.isPending}
        footer={(requestClose) => (
          <div className="flex justify-end gap-3">
            <Button
              variant="secondary"
              onClick={requestClose}
              disabled={createAssignment.isPending}
            >
              Close
            </Button>
            <Button
              type="submit"
              form={FORM_ID}
              disabled={!draft?.classId}
              status={
                createAssignment.isPending
                  ? 'loading'
                  : createAssignment.isSuccess
                    ? 'success'
                    : createAssignment.isError
                      ? 'error'
                      : 'idle'
              }
              statusLabels={{
                loading: 'Assigning…',
                success: 'Assigned',
                error: "Couldn't assign",
              }}
              onStatusSettled={() => createAssignment.reset()}
            >
              Assign course
            </Button>
          </div>
        )}
      >
        {draft ? (
          <form id={FORM_ID} onSubmit={handleAssign} className="flex flex-col gap-6">
            {createAssignment.isError ? (
              <InlineAlert tone="error">
                {`The course was not assigned. ${(createAssignment.error as Error).message || 'The server did not accept the assignment.'} Check the class and due date, then assign again.`}
              </InlineAlert>
            ) : null}
            <Select
              label="Class"
              placeholder={
                classes.isPending
                  ? 'Loading classes…'
                  : classOptions.length === 0
                    ? 'No classes yet'
                    : 'Select a class'
              }
              options={classOptions}
              value={draft.classId}
              disabled={classes.isPending || classOptions.length === 0}
              onChange={(event) =>
                setDraft((current) =>
                  current ? { ...current, classId: event.target.value } : current,
                )
              }
            />
            {classes.isError ? (
              <ErrorState compact error={classes.error} onRetry={() => void classes.refetch()} />
            ) : null}

            <Input
              type="datetime-local"
              label="Due date"
              value={draft.dueDate}
              onChange={(event) =>
                setDraft((current) =>
                  current ? { ...current, dueDate: event.target.value } : current,
                )
              }
            />

            <Switch
              checked={draft.isRequired}
              label="Required"
              onCheckedChange={(next) =>
                setDraft((current) => (current ? { ...current, isRequired: next } : current))
              }
            />

            {draft.classId ? (
              <section className="flex flex-col gap-2">
                {assignments.isPending ? (
                  <TreeSkeleton rows={2} />
                ) : assignments.isError ? (
                  <ErrorState
                    compact
                    error={assignments.error}
                    onRetry={() => void assignments.refetch()}
                  />
                ) : (assignments.data ?? []).length === 0 ? (
                  <EmptyState title="No courses assigned to this class yet" />
                ) : (
                  <ul className="flex flex-col gap-2">
                    {(assignments.data ?? []).map((assignment) => (
                      <li
                        key={assignment.assignmentId}
                        className="flex items-baseline justify-between gap-3 text-sm"
                      >
                        <Truncate className="min-w-0 text-card-foreground">
                          {assignment.courseTitle}
                        </Truncate>
                        <span className="shrink-0 tabular-nums text-muted">
                          {assignment.isMandatory ? 'Required' : 'Optional'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null}
          </form>
        ) : null}
      </Drawer>
    </NotionPage>
  );
}

export default OrgCurriculumPage;
