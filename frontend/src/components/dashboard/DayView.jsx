import TaskBlock from './TaskBlock';
import { HOURS, hourLabel } from './constants';
import './DayView.css';

const toDateStr = (d) => d.toISOString().split('T')[0];
const today = () => toDateStr(new Date());

/**
 * The hour-by-hour day grid. Renders skeletons while loading, then a row per
 * hour with its task chips (highlighting the current hour on today's date).
 */
export default function DayView({ tasks = [], loading, dateStr, activeTask, onSelect, onDone, onDelete }) {
  const nowHour = new Date().getHours();
  const tasksByHour = (hour) => tasks.filter((t) => t.scheduled_hour === hour);

  if (loading) {
    return (
      <div className="day-view">
        {[...Array(6)].map((_, i) => <div key={i} className="slot-skeleton" />)}
      </div>
    );
  }

  return (
    <div className="day-view">
      {HOURS.map((hour) => {
        const hourTasks = tasksByHour(hour);
        const isNow = hour === nowHour && dateStr === today();
        return (
          <div key={hour} className={`time-slot ${isNow ? 'now' : ''}`}>
            <div className="time-label">{hourLabel(hour)}</div>
            <div className="slot-tasks">
              {hourTasks.map((t) => (
                <TaskBlock
                  key={t.id}
                  task={t}
                  selected={activeTask?.id === t.id}
                  onSelect={onSelect}
                  onDone={onDone}
                  onDelete={onDelete}
                />
              ))}
              {!hourTasks.length && <div className="slot-empty">+ {hourLabel(hour)}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
