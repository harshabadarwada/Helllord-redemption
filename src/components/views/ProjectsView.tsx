import React, { useMemo, useState } from 'react';
import { Check, FolderKanban, Plus, Trash2 } from 'lucide-react';
import type { DomainSpace, Project, ProjectStatus } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { uid } from '../../store/defaults';
import { computeProjectProgress } from '../../utils/metrics';
import { getCountdownLabel, toDateKey } from '../../utils/dates';
import { EmptyState } from '../ui/EmptyState';
import { ProgressBar } from '../ui/ProgressBar';
import { Sheet } from '../ui/Sheet';

const STATUS_LABELS: Record<ProjectStatus, string> = {
  idea: 'Idea',
  planned: 'Planned',
  active: 'Active',
  on_hold: 'On Hold',
  done: 'Done',
};

export const ProjectsView: React.FC<{ space: DomainSpace }> = ({ space }) => {
  const { state, getSpaceData, getAccentColor, addProject, updateProject, deleteProject, notify } =
    useAppStore();
  const data = getSpaceData(space);
  const accent = getAccentColor(space);
  const categories = state.settings.categories[space];
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.label])), [categories]);

  const [filter, setFilter] = useState<'all' | ProjectStatus>('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});

  const filtered = useMemo(
    () =>
      data.projects
        .filter((p) => filter === 'all' || p.status === filter)
        .sort((a, b) => {
          const order: Record<ProjectStatus, number> = {
            active: 0,
            planned: 1,
            idea: 2,
            on_hold: 3,
            done: 4,
          };
          if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
          return (a.deadline || '9999').localeCompare(b.deadline || '9999');
        }),
    [data.projects, filter]
  );

  const addSubtask = (project: Project) => {
    const title = (subtaskDrafts[project.id] || '').trim();
    if (!title) return;
    updateProject(space, project.id, {
      subtasks: [...project.subtasks, { id: uid('st'), title, completed: false }],
    });
    setSubtaskDrafts((prev) => ({ ...prev, [project.id]: '' }));
  };

  const toggleSubtask = (project: Project, sId: string) => {
    updateProject(space, project.id, {
      subtasks: project.subtasks.map((s) => (s.id === sId ? { ...s, completed: !s.completed } : s)),
    });
  };

  const removeSubtask = (project: Project, sId: string) => {
    updateProject(space, project.id, {
      subtasks: project.subtasks.filter((s) => s.id !== sId),
    });
  };

  return (
    <div className="animate-view space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[#F4F4F5]">Projects</h1>
          <p className="mt-0.5 text-[13px] text-[#71717A]">
            {space === 'work'
              ? 'Business ventures, deliverables & work initiatives.'
              : 'Content creation, creative builds & personal projects.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setSheetOpen(true);
          }}
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          New Project
        </button>
      </header>

      {/* Filter pills */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {(['all', 'active', 'planned', 'idea', 'on_hold', 'done'] as const).map((st) => {
          const active = filter === st;
          const count =
            st === 'all' ? data.projects.length : data.projects.filter((p) => p.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${
                active
                  ? 'border-white/25 bg-[#F4F4F5] text-[#09090B]'
                  : 'border-white/[0.08] bg-[#111114] text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              {st === 'all' ? 'All' : STATUS_LABELS[st]}
              {count > 0 && <span className="tabular ml-1.5 opacity-60">{count}</span>}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-7 w-7" />}
          title={filter === 'all' ? 'No projects yet' : `No ${STATUS_LABELS[filter].toLowerCase()} projects`}
          description="Track status, deadlines and step-by-step deliverables in one clean view."
          actionLabel="+ Create Project"
          onAction={() => {
            setEditing(null);
            setSheetOpen(true);
          }}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((project) => {
            const pct = computeProjectProgress(project);
            const countdown =
              project.status !== 'done' ? getCountdownLabel(project.deadline, toDateKey()) : null;

            return (
              <article
                key={project.id}
                className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(project);
                      setSheetOpen(true);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium tracking-[0.04em] text-[#71717A] uppercase">
                      <span>{catMap.get(project.categoryId) || 'General'}</span>
                      {countdown && (
                        <>
                          <span>·</span>
                          <span className="tabular normal-case tracking-normal text-[#A1A1AA]">
                            {countdown}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 text-[17px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
                      {project.title}
                    </h3>
                    {project.description && (
                      <p className="mt-1 text-[13px] text-[#71717A]">{project.description}</p>
                    )}
                  </button>

                  <select
                    value={project.status}
                    aria-label="Project status"
                    onChange={(e) =>
                      updateProject(space, project.id, { status: e.target.value as ProjectStatus })
                    }
                    className="self-start rounded-xl border border-white/[0.09] bg-[#17171B] px-3 py-1.5 text-[12px] font-medium text-[#E4E4E7] outline-none"
                  >
                    {(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((st) => (
                      <option key={st} value={st} className="bg-[#111114]">
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <ProgressBar value={pct} color={accent} height={2.5} />
                  <span className="tabular w-9 text-right text-[12px] text-[#A1A1AA]">{pct}%</span>
                </div>

                {/* Subtasks */}
                <div className="hairline-t mt-4 pt-3.5">
                  <div className="space-y-2">
                    {project.subtasks.map((st) => (
                      <div key={st.id} className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleSubtask(project, st.id)}
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition"
                          style={{
                            borderColor: st.completed ? accent : 'rgba(255,255,255,0.2)',
                            backgroundColor: st.completed ? accent : 'transparent',
                          }}
                        >
                          {st.completed && <Check className="h-2.5 w-2.5 stroke-[3] text-[#09090B]" />}
                        </button>
                        <span
                          className={`flex-1 text-[13px] ${
                            st.completed ? 'text-[#52525B] line-through' : 'text-[#D4D4D8]'
                          }`}
                        >
                          {st.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeSubtask(project, st.id)}
                          aria-label="Remove item"
                          className="text-[#3F3F46] hover:text-[#E49595]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      addSubtask(project);
                    }}
                    className="mt-3 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={subtaskDrafts[project.id] || ''}
                      onChange={(e) =>
                        setSubtaskDrafts((prev) => ({ ...prev, [project.id]: e.target.value }))
                      }
                      placeholder="+ Add checklist step..."
                      className="w-full rounded-lg bg-white/[0.03] px-3 py-1.5 text-[12.5px] text-[#E4E4E7] placeholder-[#52525B] outline-none focus:bg-white/[0.06]"
                    />
                    {(subtaskDrafts[project.id] || '').trim() && (
                      <button
                        type="submit"
                        className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11.5px] font-medium text-[#F4F4F5]"
                      >
                        Add
                      </button>
                    )}
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ProjectEditorSheet
        open={sheetOpen}
        project={editing}
        categories={categories}
        onClose={() => setSheetOpen(false)}
        onSave={(payload) => {
          if (editing) {
            updateProject(space, editing.id, payload);
            notify('Project updated');
          } else {
            addProject(space, { ...payload, subtasks: [] });
            notify('Project created');
          }
          setSheetOpen(false);
        }}
        onDelete={
          editing
            ? () => {
                deleteProject(space, editing.id);
                setSheetOpen(false);
              }
            : undefined
        }
      />
    </div>
  );
};

const ProjectEditorSheet: React.FC<{
  open: boolean;
  project: Project | null;
  categories: Array<{ id: string; label: string }>;
  onClose: () => void;
  onSave: (payload: Omit<Project, 'id' | 'space' | 'createdAt' | 'updatedAt' | 'subtasks'>) => void;
  onDelete?: () => void;
}> = ({ open, project, categories, onClose, onSave, onDelete }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setTitle(project?.title ?? '');
    setDescription(project?.description ?? '');
    setCategoryId(project?.categoryId ?? categories[0]?.id ?? '');
    setStatus(project?.status ?? 'active');
    setDeadline(project?.deadline ?? '');
    setNotes(project?.notes ?? '');
  }, [open, project, categories]);

  return (
    <Sheet open={open} onClose={onClose} title={project ? 'Edit Project' : 'New Project'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onSave({
            title: title.trim(),
            description: description.trim() || undefined,
            categoryId,
            status,
            deadline: deadline || undefined,
            notes: notes.trim() || undefined,
          });
        }}
        className="space-y-4"
      >
        <div>
          <label className="field-label">Project name</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="field" placeholder="e.g. Security Lab Writeups" />
        </div>
        <div>
          <label className="field-label">Short description</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="field" placeholder="Scope or outcome..." />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="field"
            >
              {(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((st) => (
                <option key={st} value={st} className="bg-[#111114]">
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Deadline</label>
            <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className="field tabular" />
          </div>
        </div>
        <div>
          <label className="field-label">Category</label>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="field">
            {categories.map((c) => (
              <option key={c.id} value={c.id} className="bg-[#111114]">
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label">Notes</label>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="field resize-none" />
        </div>
        <div className="flex items-center justify-between pt-2">
          {onDelete ? (
            <button type="button" onClick={onDelete} className="btn-danger">
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
            <button type="submit" className="btn-primary">Save</button>
          </div>
        </div>
      </form>
    </Sheet>
  );
};
