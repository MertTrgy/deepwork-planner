import { useState } from 'react';
import { Input, Select, Button } from '../../ds';
import { TYPE_META, HOURS, hourLabel } from './constants';
import './QuickAdd.css';

/** Add-a-task bar: design-system Input + Selects + Button. */
export default function QuickAdd({ onAdd }) {
  const [title, setTitle] = useState('');
  const [type, setType]   = useState('deep');
  const [hour, setHour]   = useState(new Date().getHours());

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onAdd({ title: title.trim(), type, scheduled_hour: hour, duration_minutes: 60, status: 'todo' });
    setTitle('');
  };

  return (
    <form className="quick-add" onSubmit={submit}>
      <Input
        placeholder="Add a task and press Enter…"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        autoFocus
      />
      <div className="quick-row">
        <Select value={type} onChange={(e) => setType(e.target.value)}>
          {Object.entries(TYPE_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <Select value={hour} onChange={(e) => setHour(parseInt(e.target.value, 10))}>
          {HOURS.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
        </Select>
        <Button type="submit">Add</Button>
      </div>
    </form>
  );
}
