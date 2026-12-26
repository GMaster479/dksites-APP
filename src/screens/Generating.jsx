import { useEffect, useState } from 'react';
import { Button } from '../components/Bits.jsx';
import { generateSite } from '../api/engine.js';

// The bar shows real progress from the server: it moves when a stage starts, and during the
// long one (writing the site) it follows how much has actually been written.

export default function Generating({ go, project }) {
  const [live, setLive] = useState({ stage: 'Getting started…', pct: 0 });
  const [error, setError] = useState(null);

  function start() {
    setError(null);
    setLive({ stage: 'Getting started…', pct: 0 });
    generateSite(project, (stage, p) => setLive((cur) => ({ stage, pct: Math.max(cur.pct, Math.round((p || 0) * 100)) })))
      // justBuilt: lets the app offer "save to your home screen" to an active person.
      .then((res) => { go('editor', { ...res, justBuilt: true }); })
      .catch((e) => setError(e.message || 'The build stopped before finishing.'));
  }

  useEffect(() => { start(); }, []);

  if (error) {
    return (
      <div className="page">
        <h1>Your site didn’t finish building</h1>
        <p className="sub">Nothing was charged, and your logo and photos are saved. This is usually temporary, so trying again normally works.</p>
        <p className="muted" style={{ margin: 0 }}>What went wrong: {error}</p>
        <div className="row">
          <Button onClick={start}>Try again</Button>
          <Button variant="ghost" onClick={() => go('extras')}>Go back</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="center container">
      <h1>Building your site</h1>
      <div className="buildbar">
        <div className="buildbar__track" role="progressbar" aria-label="Building your site" aria-valuemin={0} aria-valuemax={100} aria-valuenow={live.pct}>
          <div className="buildbar__fill" style={{ width: `${Math.max(live.pct, 2)}%` }} />
        </div>
        <div className="buildbar__row"><span aria-live="polite">{live.stage}</span><span className="buildbar__pct">{live.pct}%</span></div>
      </div>
      <p className="muted" style={{ maxWidth: '38ch' }}>Usually 3 to 5 minutes. Keep this page open; your site will appear here when it’s ready.</p>
    </div>
  );
}
