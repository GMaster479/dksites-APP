import { useEffect, useState } from 'react';
import { Button, Confirm } from './Bits.jsx';
import { metaAvailable, metaConnection, metaChoosePage, metaRefresh, metaDisconnect, metaStartUrl } from '../api/engine.js';

// Connect Facebook + Instagram. We only READ: Page info, the linked Instagram, recent posts.
//
// mode="extras": before the first build. Connecting is all there is to do — the build picks
//   up their description, hours (if Google has none), links and best photos by itself.
// mode="editor": on an existing site. Each use is STAGED like any other change (links,
//   their own words, chosen photos, the latest-posts feed), so nothing happens until
//   they press "Update my site".
//
// Until Meta approves the app, the server only says "enabled" for admins and testers, so
// everyone else never sees this panel.

const fmtAgo = (t) => {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 2) return 'just now';
  if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} hour${h > 1 ? 's' : ''} ago` : `${Math.round(h / 24)} day${h >= 48 ? 's' : ''} ago`;
};

const day = (at) => { try { return at ? new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''; } catch { return ''; } };

function Posts({ title, posts }) {
  if (!posts?.length) return null;
  return (
    <>
      <span className="social__label">{title}</span>
      <ul className="social__posts">
        {posts.map((p) => (
          <li key={p.id}>
            {p.image ? <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="social__noimg" aria-hidden="true">Aa</span>}
            <span><span className="social__cap">{p.caption || 'Photo post'}</span><span className="muted">{day(p.at)}</span></span>
          </li>
        ))}
      </ul>
    </>
  );
}

// What we read from each account, kept apart, so the owner can see exactly what came from
// Facebook and what came from Instagram.
function WhatWeRead({ c }) {
  const pg = c.page || {};
  const ig = c.instagram;
  return (
    <div className="social__read">
      <section aria-label="From your Facebook Page">
        <strong>From your Facebook Page: {pg.name}</strong>
        <dl>
          {pg.category && <div><dt>Category</dt><dd>{pg.category}</dd></div>}
          {pg.about && <div><dt>About</dt><dd>{pg.about}</dd></div>}
          {pg.phone && <div><dt>Phone</dt><dd>{pg.phone}</dd></div>}
          {pg.address && <div><dt>Address</dt><dd>{pg.address}</dd></div>}
          {pg.hours?.length > 0 && <div><dt>Hours</dt><dd>{pg.hours.map((h) => <span key={h} style={{ display: 'block' }}>{h}</span>)}</dd></div>}
        </dl>
        <Posts title="Latest Page posts" posts={c.latest?.facebook} />
      </section>
      <section aria-label="From your Instagram">
        {ig ? (
          <>
            <strong className="social__ig">
              {ig.picture && <img src={ig.picture} alt="" referrerPolicy="no-referrer" />}
              From your Instagram: @{ig.username}
            </strong>
            {ig.bio && <dl><div><dt>Bio</dt><dd>{ig.bio}</dd></div></dl>}
            <Posts title="Latest Instagram posts" posts={c.latest?.instagram} />
          </>
        ) : (
          <>
            <strong>No Instagram found</strong>
            <span className="muted">To use your Instagram photos, switch it to a Business or Creator account, link it to this Page, then connect again.</span>
          </>
        )}
      </section>
    </div>
  );
}

export default function SocialConnect({ previewId, mode = 'editor', ensureId, pending = [], onStage, onUnstage }) {
  const [avail, setAvail] = useState(null);
  const [c, setC] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(null);
  const [picked, setPicked] = useState([]);
  const [confirmOff, setConfirmOff] = useState(false);
  const [showAll, setShowAll] = useState(24);

  useEffect(() => { metaAvailable().then(setAvail); }, []);
  useEffect(() => {
    if (!avail?.enabled || !previewId) return;
    metaConnection(previewId).then(setC).catch((e) => setErr(e.message));
  }, [avail?.enabled, previewId]);
  // While the builder is still looking through their photos, check back every few seconds.
  useEffect(() => {
    if (!c?.ranking || !previewId) return;
    let tries = 0;
    const t = setInterval(() => {
      if (++tries > 40) return clearInterval(t);
      metaConnection(previewId).then((x) => { setC(x); if (!x.ranking) clearInterval(t); }).catch(() => {});
    }, 4000);
    return () => clearInterval(t);
  }, [c?.ranking, previewId]);

  if (!avail?.enabled) return null;

  const connect = () => {
    const id = previewId || ensureId?.();
    if (id) window.location.href = metaStartUrl(id, mode === 'extras' ? 'extras' : 'editor');
  };
  const run = async (key, fn) => {
    setBusy(key); setErr(null);
    try { const r = await fn(); if (r) setC(r); } catch (e) { setErr(e.message || 'That didn’t work.'); }
    setBusy(null);
  };

  const staged = (kind) => pending.find((p) => p.kind === kind);
  const stageBtn = (kind, label, meta, text) => staged(kind) ? (
    <span className="social__done">✓ Added to your changes <button className="link" onClick={() => onUnstage?.(staged(kind).id)}>Undo</button></span>
  ) : (
    <Button variant="ghost" onClick={() => onStage?.({ id: `${kind}-${Date.now()}`, kind, label, instruction: null, meta })}>{text}</Button>
  );

  // ---- not connected yet ----
  if (!c || (!c.connected && !c.choosing?.length)) {
    return (
      <div className="social card">
        <div className="social__head">
          <span className="social__logos" aria-hidden="true">f · ◎</span>
          <div>
            <strong>Connect your Facebook and Instagram</strong>
            <p className="muted">
              {mode === 'extras'
                ? 'We’ll read how you describe your business, your hours and your best recent photos, and build them in.'
                : 'Use your own description and photos on your site, and show your latest posts.'}
              {' '}We only read your Page. We never post anything.
            </p>
          </div>
        </div>
        {avail.testing && <p className="social__test">Testing mode: only works for Facebook accounts added to the DK Sites app.</p>}
        <Button onClick={connect}>Connect Facebook</Button>
        {err && <p className="ask__err">{err}</p>}
      </div>
    );
  }

  // ---- they manage several Pages: which one is this business? ----
  if (!c.connected && c.choosing?.length) {
    return (
      <div className="social card">
        <strong>Which Page is this business?</strong>
        <div className="social__pages">
          {c.choosing.map((p) => (
            <button key={p.id} className="card card--tap social__page" disabled={!!busy}
              onClick={() => run(p.id, () => metaChoosePage(previewId, p.id))}>
              {p.picture ? <img src={p.picture} alt="" referrerPolicy="no-referrer" /> : <span className="social__ph" />}
              <span><strong>{busy === p.id ? 'Connecting…' : p.name}</strong>
                <span className="muted">{[p.category, p.instagram?.username && `@${p.instagram.username}`].filter(Boolean).join(' · ')}</span></span>
            </button>
          ))}
        </div>
        {err && <p className="ask__err">{err}</p>}
      </div>
    );
  }

  // ---- connected ----
  // Every photo we found, the builder's picks first. Flyers/text graphics it flagged are tucked away.
  const allPhotos = (c.photos?.length ? c.photos : (c.posts || []).filter((p) => !p.video)).filter((p) => !p.hidden);
  const picksN = allPhotos.filter((p) => p.pick).length;
  const igN = allPhotos.filter((p) => p.source === 'instagram').length;
  const fromWhere = [igN && `${igN} from Instagram`, allPhotos.length - igN && `${allPhotos.length - igN} from Facebook`].filter(Boolean).join(', ');
  const togglePick = (id) => setPicked((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id].slice(0, 12)));
  return (
    <div className="social card">
      <div className="social__head">
        {c.page?.picture ? <img className="social__avatar" src={c.page.picture} alt="" referrerPolicy="no-referrer" /> : <span className="social__ph" />}
        <div>
          <strong>{c.page?.name || 'Your Page'}</strong>
          <p className="muted">
            {[c.page?.link && 'Facebook', c.instagram?.username && `Instagram @${c.instagram.username}`].filter(Boolean).join(' · ')}
            {c.fetchedAt ? ` · checked ${fmtAgo(c.fetchedAt)}` : ''}
          </p>
        </div>
      </div>

      {c.needsReconnect && (
        <div className="alert" style={{ marginTop: 12 }}>
          <strong>Facebook ended this connection.</strong>
          <p className="muted" style={{ margin: '4px 0 10px' }}>That happens after a password change or if access was removed. Connect again to keep things up to date.</p>
          <Button variant="ghost" onClick={connect}>Connect again</Button>
        </div>
      )}

      <WhatWeRead c={c} />

      {mode === 'extras' ? (
        <p className="muted" style={{ margin: '12px 0 0' }}>
          ✓ Connected. We’ll use {[c.found?.description && 'how you describe yourselves', c.found?.hours && 'your hours if Google doesn’t have them', 'your links', c.photoCount ? `the best of your ${c.photoCount} photos` : (c.found?.photos && 'your best recent photos')].filter(Boolean).join(', ')} when we build.
          {c.ranking && <span className="social__looking"> Looking through your photos now…</span>}
          {!c.ranking && c.picks?.length > 0 && <span className="social__looking"> Picked {c.picks.length} favorites so far.</span>}
        </p>
      ) : (
        <div className="social__uses">
          <div className="social__use">
            <div><strong>Your Facebook and Instagram links</strong><span className="muted">As icons on your site, and so Google connects your site to your pages.</span></div>
            {stageBtn('meta-socials', 'Add Facebook & Instagram links', { socials: true }, 'Add the links')}
          </div>

          {c.about && (
            <div className="social__use">
              <div>
                <strong>How you describe yourselves</strong>
                <blockquote className="social__quote">{c.about}</blockquote>
                <span className="muted">Updates your intro and about text to match. Nothing else changes.</span>
              </div>
              {stageBtn('meta-info', 'Use our Facebook description', { useInfo: true }, 'Use this')}
            </div>
          )}

          <div className="social__use">
            <div>
              <strong>{c.feedOn ? 'Your latest posts are on your site' : 'Show your latest posts on your site'}</strong>
              <span className="muted">{c.feedOn ? 'They update every night on their own.' : 'A section with your 6 newest photo posts. Updates every night on its own. Photos are copied to your site, so it never breaks.'}</span>
            </div>
            {c.feedOn
              ? stageBtn('meta-removefeed', 'Remove the latest posts section', { removeFeed: true }, 'Remove it')
              : stageBtn('meta-feed', 'Show our latest posts', { feed: true }, 'Add it')}
          </div>

          {allPhotos.length > 0 && (
            <div className="social__use social__use--col">
              <div>
                <strong>Use your photos on the site</strong>
                <span className="muted">
                  {c.ranking
                    ? `Looking through your ${c.photoCount || allPhotos.length} photos to find the best ones…`
                    : picksN
                      ? `We went through ${c.photoCount || allPhotos.length} of your photos. Our ${picksN} favorites are marked ★. Tap any you like; they go where they fit best.`
                      : 'Tap the ones you like. They go where they fit best, replacing weaker photos.'}
                </span>
                <span className="muted">{fromWhere}. Each one is labeled IG or FB.</span>
                {picksN > 0 && !picked.length && (
                  <button className="link" style={{ alignSelf: 'flex-start', marginTop: 4 }}
                    onClick={() => setPicked(allPhotos.filter((p) => p.pick).map((p) => p.id).slice(0, 8))}>Select our {picksN} favorites</button>
                )}
              </div>
              <div className="social__grid">
                {allPhotos.slice(0, showAll).map((p) => (
                  <button key={p.id} type="button" className={`social__pic ${picked.includes(p.id) ? 'social__pic--on' : ''}`}
                    aria-pressed={picked.includes(p.id)} onClick={() => togglePick(p.id)} title={p.caption || ''}>
                    <img src={p.image} alt={p.caption ? p.caption.slice(0, 80) : 'Photo'} loading="lazy" referrerPolicy="no-referrer" />
                    <span className="social__src" aria-label={p.source === 'instagram' ? 'From Instagram' : 'From Facebook'}>{p.source === 'instagram' ? 'IG' : 'FB'}</span>
                    {p.pick && !picked.includes(p.id) && <span className="social__star" aria-label="Our pick">★</span>}
                    {picked.includes(p.id) && <span className="social__tick" aria-hidden="true">✓</span>}
                  </button>
                ))}
              </div>
              {allPhotos.length > showAll && (
                <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setShowAll((n) => n + 24)}>
                  Show more ({allPhotos.length - showAll} more)
                </button>
              )}
              {staged('meta-photos') ? stageBtn('meta-photos') : (
                <Button variant="ghost" disabled={!picked.length}
                  onClick={() => { onStage?.({ id: `meta-photos-${Date.now()}`, kind: 'meta-photos', label: `${picked.length} photo${picked.length > 1 ? 's' : ''} from Facebook/Instagram`, instruction: null, meta: { photoIds: picked } }); setPicked([]); }}>
                  {picked.length ? `Use ${picked.length} photo${picked.length > 1 ? 's' : ''}` : 'Pick photos above'}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="social__foot">
        <button className="link" disabled={!!busy} onClick={() => run('refresh', () => metaRefresh(previewId))}>{busy === 'refresh' ? 'Checking…' : 'Check for new posts'}</button>
        <button className="link" onClick={() => setConfirmOff(true)}>Disconnect</button>
      </div>
      {err && <p className="ask__err">{err}</p>}

      {confirmOff && (
        <Confirm title="Disconnect Facebook?" yes="Disconnect" onNo={() => setConfirmOff(false)}
          onYes={() => { setConfirmOff(false); run('off', async () => { await metaDisconnect(previewId); return { ...avail, connected: false }; }); }}>
          <p style={{ margin: 0 }}>We’ll stop reading your Page and delete what we saved from it.</p>
          {c.feedOn && <p className="muted" style={{ margin: '10px 0 0' }}>The latest posts section on your site will hide itself.</p>}
        </Confirm>
      )}
    </div>
  );
}
