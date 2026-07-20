import './ScoreWidget.css';

/** Compact 3-up stats under the score widget (deep hours / done / pomodoros). */
export default function SidebarStats({ summary }) {
  return (
    <div className="sidebar-stats">
      <div className="s-stat">
        <span className="s-stat-val">{summary?.deep_hours || 0}h</span>
        <span className="s-stat-key">Deep work</span>
      </div>
      <div className="s-stat">
        <span className="s-stat-val">{summary?.done_tasks || 0}/{summary?.total_tasks || 0}</span>
        <span className="s-stat-key">Done</span>
      </div>
      <div className="s-stat">
        <span className="s-stat-val">{summary?.pomodoros || 0}</span>
        <span className="s-stat-key">Pomodoros</span>
      </div>
    </div>
  );
}
