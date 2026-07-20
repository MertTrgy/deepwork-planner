import { TYPE_META } from './constants';

/** A single scheduled task chip in the day grid. */
export default function TaskBlock({ task, selected, onSelect, onDone, onDelete }) {
  const meta = TYPE_META[task.type] || TYPE_META.shallow;
  return (
    <div
      className={`task-block ${task.status === 'done' ? 'done' : ''} ${selected ? 'selected' : ''}`}
      style={{ borderLeftColor: meta.color, background: selected ? meta.bg : '' }}
      onClick={() => onSelect(task)}
    >
      <span className="task-dot" style={{ background: meta.color }} />
      <span className="task-name">{task.title}</span>
      <span className="task-dur">{task.duration_minutes}m</span>
      <button className="task-check" onClick={(e) => { e.stopPropagation(); onDone(task.id); }}>
        {task.status === 'done' ? '✓' : ''}
      </button>
      <button className="task-del" onClick={(e) => { e.stopPropagation(); onDelete(task.id); }}>✕</button>
    </div>
  );
}
