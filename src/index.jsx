import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css'; // before the site's own (App.jsx), which builds on it
import App from './App.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><App /></React.StrictMode>
);
