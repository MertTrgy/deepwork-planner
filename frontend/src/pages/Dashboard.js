import { useState } from 'react';
import { useDailySummary, useHabits } from '../hooks/useTasks';
import AIAssistant from '../components/AIAssistant';
import InsightCard from '../components/InsightCard';
import Sidebar from '../components/layout/Sidebar';
import DateNav from '../components/layout/DateNav';
import ScoreWidget from '../components/dashboard/ScoreWidget';
import SidebarStats from '../components/dashboard/SidebarStats';
import QuickAdd from '../components/dashboard/QuickAdd';
import DayView from '../components/dashboard/DayView';
import PomodoroTimer from '../components/dashboard/PomodoroTimer';
import HabitsPanel from '../components/dashboard/HabitsPanel';
import TypeLegend from '../components/dashboard/TypeLegend';
import '../components/layout/shell.css';

const toDateStr = (d) => d.toISOString().split('T')[0];
const today = () => toDateStr(new Date());
const fmtDate = (ds) => new Date(ds + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export default function Dashboard() {
  const [dateStr, setDateStr]       = useState(today());
  const [activeTask, setActiveTask] = useState(null);

  const { summary, loading, refetch, addTask, markDone, deleteTask } = useDailySummary(dateStr);
  const { habits, toggleHabit } = useHabits(dateStr);

  const shiftDay = (delta) => {
    const d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + delta);
    const next = toDateStr(d);
    if (delta > 0 && next > today()) return;
    setDateStr(next);
  };

  const dateObj = new Date(dateStr + 'T12:00:00');

  return (
    <div className="dw-app">
      <Sidebar active="today">
        <div className="dw-date-block">
          <div className="dw-date-num">{dateObj.getDate()}</div>
          <div className="dw-date-label">
            {dateObj.toLocaleDateString('en-GB', { weekday: 'long', month: 'long' })}
          </div>
        </div>
        <ScoreWidget score={summary?.focus_score} />
        <SidebarStats summary={summary} />
      </Sidebar>

      {/* Day view */}
      <main className="dw-main">
        <DateNav
          title={fmtDate(dateStr)}
          onPrev={() => shiftDay(-1)}
          onNext={() => shiftDay(1)}
          nextDisabled={dateStr === today()}
        />
        <div className="dw-scroll">
          <QuickAdd onAdd={addTask} />
          <InsightCard />
          <DayView
            tasks={summary?.tasks || []}
            loading={loading}
            dateStr={dateStr}
            activeTask={activeTask}
            onSelect={setActiveTask}
            onDone={markDone}
            onDelete={deleteTask}
          />
        </div>
      </main>

      {/* Right rail */}
      <aside className="dw-right">
        <PomodoroTimer activeTask={activeTask} date={dateStr} onComplete={refetch} />
        <HabitsPanel habits={habits} onToggle={toggleHabit} />
        <TypeLegend />
      </aside>

      {/* Floating AI coach */}
      <AIAssistant />
    </div>
  );
}
