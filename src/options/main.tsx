import React from 'react';
import ReactDOM from 'react-dom/client';
import '../../index.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <React.StrictMode>
        <div className="options-container glass-panel">
            <h1 className="options-title">Tab Manager Options</h1>
            <p className="options-description">LLM configuration will go here.</p>
        </div>
    </React.StrictMode>
);
