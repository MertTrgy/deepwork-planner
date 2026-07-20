// Task-type colour coding (data colours, shared by the day view + legend).
export const TYPE_META = {
  deep:     { label: 'Deep Work', color: '#6366F1', bg: '#6366F112' },
  shallow:  { label: 'Shallow',   color: '#71717A', bg: '#71717A12' },
  admin:    { label: 'Admin',     color: '#D97706', bg: '#D9770612' },
  personal: { label: 'Personal',  color: '#16A34A', bg: '#16A34A12' },
};

export const TIMER_MODES = [
  { label: 'Pomodoro', minutes: 25, type: 'pomodoro' },
  { label: '50 min',   minutes: 50, type: 'deep'     },
  { label: 'Break',    minutes:  5, type: 'break'    },
];

export const HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];

export const hourLabel = (h) => (h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h - 12}pm`);
