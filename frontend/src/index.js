import React from 'react';
import ReactDOM from 'react-dom/client';
import './ds/ds.css';   // design-system fonts + tokens (global)
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';

// deepwork is a dark-themed app: opt the whole tree into the design-system's
// dark token set (see design-system/ui/tokens.css → [data-theme="dark"]).
document.documentElement.setAttribute('data-theme', 'dark');

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
