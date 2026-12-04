import { useState } from 'react';
import { generatePath, useNavigate } from 'react-router-dom';
import {
  Button,
  Drawer,
  ErrorState,
  Icon,
  Tree,
  TreeItem,
  TreeSkeleton,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { formatDuration, pluralize } from '@/shared/utils';
import {
  useCourseModulesProgress,
  useModuleItemsProgress,
} from '@/features/progress/hooks/useProgress';
import {
  useLearnCourse,
  useLearnCourseModules,
  useLearnModuleItems,
} from '../../hooks/useCurriculum';
import type { ModuleDto, ModuleItemDto } from '../../types';
import { getModuleItemRoute } from '../../hooks/useCourseSequence';
import { ItemKindIcon } from './ItemKindIcon';

interface CourseOutlineDrawerProps {
  open: boolean;
  courseId: number;
  /** Item the learner is on; its row is selected. */
  currentItemId?: number;
  /** Module the learner is in; it starts expanded. */
  currentModuleId?: number;
  onClose: () => void;
}

const noop = () => undefined;

interface ItemNodeProps {
  item: ModuleItemDto;
  /** `{module}.{position}` index shown before the title. */
  index: string;
  completed: boolean;
  canAccess: boolean;
  selected: boolean;
  onOpen: (route: string) => void;
}

function ItemNode({ item, index, completed, canAccess, selected, onOpen }: ItemNodeProps) {
  const route = getModuleItemRoute(item);
  const unavailableLab = item.kind === 'lab' && (item.lab?.stepCount ?? 0) === 0;
  const available = canAccess && route !== null && !unavailableLab;

  return (
    <TreeItem
      id={`outline-item-${item.itemId}`}
      level={2}
      label={
        <span className="flex min-w-0 items-center gap-2">
          <ItemKindIcon kind={item.kind} contentType={item.contentType} size={18} />
          <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
            {index}
          </span>
          <span className="truncate">{item.title}</span>
        </span>
      }
      meta={
        canAccess ? (
          completed ? (
            <Icon name="check-circle" filled size={16} title="Completed" className="text-success" />
          ) : undefined
        ) : (
          <Icon name="lock" size={16} title="Locked" />
        )
      }
      expandable={false}
      open={false}
      onToggle={noop}
      selected={selected}
      muted={!available}
      onActivate={available && route ? () => onOpen(route) : undefined}
    />
  );
}

interface ModuleNodeProps {
  module: ModuleDto;
  canAccess: boolean;
  currentItemId?: number;
  moduleCompleted: boolean;
  initiallyOpen: boolean;
  onOpenItem: (route: string) => void;
}

/** One module row; its items load lazily the first time it is expanded. */
function ModuleNode({
  module,
  canAccess,
  currentItemId,
  moduleCompleted,
  initiallyOpen,
  onOpenItem,
}: ModuleNodeProps) {
  const [open, setOpen] = useState(initiallyOpen);
  const items = useLearnModuleItems(module.moduleId, open);
  const itemsProgress = useModuleItemsProgress(module.moduleId, open && canAccess);
  const sortedItems = [...(items.data ?? [])].sort((a, b) => a.position - b.position);
  const completedIds = new Set(
    (itemsProgress.data ?? []).filter((row) => row.isCompleted).map((row) => row.itemId),
  );
  const duration = formatDuration({ minutes: module.estimatedMinutes });

  return (
    <TreeItem
      id={`outline-module-${module.moduleId}`}
      level={1}
      label={
        <span className="flex min-w-0 flex-col">
          <span className="truncate">
            <span className="mr-2 font-mono text-xs tabular-nums text-muted-foreground">
              {module.moduleOrder}
            </span>
            {module.title}
          </span>
          <span className="truncate text-xs font-normal text-muted-foreground">
            {[pluralize(module.lessonCount, 'item', 'items'), duration].filter(Boolean).join(' · ')}
          </span>
        </span>
      }
      meta={
        canAccess ? (
          moduleCompleted ? (
            <Icon
              name="check-circle"
              filled
              size={16}
              title="Module completed"
              className="text-success"
            />
          ) : undefined
        ) : (
          <Icon name="lock" size={16} title="Locked" />
        )
      }
      icon="module"
      expandable
      open={open}
      onToggle={() => setOpen((value) => !value)}
      muted={!canAccess}
      loading={open && items.isPending}
      error={open && items.isError ? items.error : undefined}
      onRetry={() => void items.refetch()}
    >
      {sortedItems.map((item) => (
        <ItemNode
          key={item.itemId}
          item={item}
          index={`${module.moduleOrder}.${item.position}`}
          completed={completedIds.has(item.itemId)}
          canAccess={canAccess}
          selected={item.itemId === currentItemId}
          onOpen={onOpenItem}
        />
      ))}
    </TreeItem>
  );
}

/**
 * Course outline in a shared drawer: modules as expandable tree rows, items loaded lazily.
 * Keyboard tree navigation comes from `Tree`; Enter opens an item and closes the drawer.
 * Locked courses show the outline muted with lock icons and cannot be opened.
 */
export function CourseOutlineDrawer({
  open,
  courseId,
  currentItemId,
  currentModuleId,
  onClose,
}: CourseOutlineDrawerProps) {
  const navigate = useNavigate();
  const course = useLearnCourse(courseId, open);
  const modules = useLearnCourseModules(courseId, open);
  const canAccess = course.data?.access.canAccess === true;
  const modulesProgress = useCourseModulesProgress(courseId, open && canAccess);
  const completedModuleIds = new Set(
    (modulesProgress.data ?? []).filter((row) => row.isCompleted).map((row) => row.moduleId),
  );

  function openItem(route: string) {
    navigate(route);
    onClose();
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Course outline"
      size="md"
      footer={
        <Button
          variant="ghost"
          iconName="course"
          href={generatePath(ROUTES.LEARN_COURSE, { courseId: String(courseId) })}
        >
          Open course
        </Button>
      }
    >
      {modules.isError ? (
        <ErrorState error={modules.error} onRetry={() => void modules.refetch()} />
      ) : modules.isPending ? (
        <TreeSkeleton rows={5} />
      ) : (
        <Tree ariaLabel="Course outline">
          {(modules.data ?? []).map((module) => (
            <ModuleNode
              key={module.moduleId}
              module={module}
              canAccess={canAccess}
              currentItemId={currentItemId}
              moduleCompleted={completedModuleIds.has(module.moduleId)}
              initiallyOpen={module.moduleId === currentModuleId}
              onOpenItem={openItem}
            />
          ))}
        </Tree>
      )}
    </Drawer>
  );
}

export default CourseOutlineDrawer;
