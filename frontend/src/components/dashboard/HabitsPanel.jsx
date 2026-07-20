import './RightRail.css';

/** Habit checklist for the right rail. */
export default function HabitsPanel({ habits = [], onToggle }) {
  return (
    <div className="rail-section">
      <div className="rail-label">Habits</div>
      {habits.map((h) => (
        <div key={h.id} className="habit-row">
          <span className="habit-name">{h.habit_name}</span>
          <button
            className={`habit-check ${h.completed ? 'done' : ''}`}
            onClick={() => onToggle(h.id, !h.completed)}
          >
            {h.completed ? '✓' : ''}
          </button>
        </div>
      ))}
    </div>
  );
}
