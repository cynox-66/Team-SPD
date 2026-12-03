import { useEffect, useMemo, useRef, useState } from 'react';
import Cubes from './bits/Cubes';
import MetallicPaint from './bits/MetallicPaint';
import { sounds, unlockAudio } from './sound';
import { useLenis, useReveal, useScrollProgress, useUnlockAudio } from './hooks';

const SCENES = [0, 1, 2, 3] as const;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function Reveal({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={`rv ${className}`} style={{ ['--d' as string]: `${delay}s` }}>
      {children}
    </div>
  );
}

function Header() {
  const [muted, setMuted] = useState(() => localStorage.getItem('faultline-muted') === '1');
  return (
    <header className="top">
      <div className="wrap">
        <a className="brand" href="/" aria-label="Faultline home">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="#d5ff40" />
            <path d="M8 22l6-12 4 8 6-8" stroke="#10140a" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Faultline
        </a>
        <nav className="nav" aria-label="Sections">
          <a href="#ways">Ways to use</a>
          <a href="#maps">Two maps</a>
          <a href="/pricing">Pricing</a>
          <a href="/docs">Docs</a>
          <a href="/setup">AI tool setup</a>
        </nav>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            type="button"
            className={`sound-toggle${muted ? '' : ' on'}`}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            aria-pressed={!muted}
            onClick={() => {
              unlockAudio();
              const next = !muted;
              setMuted(next);
              localStorage.setItem('faultline-muted', next ? '1' : '0');
              if (!next) sounds.click();
            }}
          >
            {muted ? (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></svg>
            ) : (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.6 5.4a9 9 0 0 1 0 13.2" /></svg>
            )}
          </button>
          <a className="btn" href="/app/">Open Faultline</a>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const scrollProgress = useScrollProgress(trackRef);
  // QA hook: ?p=0..1 pins the scrub for screenshots.
  const forced = Number(new URLSearchParams(window.location.search).get('p'));
  const flat = new URLSearchParams(window.location.search).has('flat');
  const progress = Number.isNaN(forced) || !new URLSearchParams(window.location.search).has('p') ? scrollProgress : forced;
  const scene = Math.min(SCENES.length - 1, Math.floor(progress * SCENES.length));
  const [playedScene, setPlayedScene] = useState(-1);

  useEffect(() => {
    if (scene !== playedScene) {
      setPlayedScene(scene);
      if (playedScene >= 0) {
        if (scene === SCENES.length - 1) sounds.settle();
        else sounds.scene();
      }
    }
  }, [scene, playedScene]);

  // Scroll-scrubbed cube grid: spread wide and calm at the top, tight and
  // charged toward the final scene.
  const cubeProps = useMemo(() => {
    const t = progress;
    const charge = Math.min(1, Math.max(0, (t - 0.45) / 0.45));
    return {
      gridSize: 13,
      gap: lerp(0.34, 0.14, t),
      maxAngle: lerp(22, 62, t),
      faceColor: '#15171a',
      edgeColor: charge > 0.55 ? '#d5ff40' : '#5f6a4e',
      faceOpacity: lerp(0.1, 0.2, charge),
      shading: 0.9,
      edgeWidth: 1,
      radius: lerp(2.8, 5, t),
      speed: lerp(0.5, 1.6, t),
      brush: 1,
      perspective: lerp(0.2, 0.65, t),
      autoAnimate: true,
      rippleOnClick: true,
      rippleColor: '#d5ff40',
      intro: true,
    };
  }, [progress]);

  return (
    <div className={`hero-track${flat ? ' flat' : ''}`} ref={trackRef}>
      <section className="hero-stage" aria-label="Faultline intro">
        <div className="hero-cubes" aria-hidden="true">
          <Cubes {...cubeProps} style={{ width: '100%', height: '100%' }} />
        </div>
        <div className="hero-vignette" aria-hidden="true" />
        <div className="rail" aria-hidden="true">
          <span className="rail-label">READ-ONLY CHANGE-RISK MAPS</span>
          <div className="rail-dots">
            {SCENES.map((s) => (
              <span key={s} className={`rail-dot${s === scene ? ' active' : ''}`} />
            ))}
          </div>
          <span className="rail-pct">{Math.round(progress * 100)}%</span>
        </div>
        <div className="hero-copy">
          <div className="wrap">
            <div className="hero-scenes">
              <div className={`hero-scene${scene === 0 ? ' active' : ' behind'}`}>
                <span className="kicker">Read-only change-risk maps</span>
                <h1 className="hero-title" style={{ marginTop: 22 }}>
                  See what a change can break,{' '}
                  <span className="metal">
                    <span className="metal-inner">
                      <span className="metal-base" aria-hidden="true">before you make it.</span>
                      <MetallicPaint
                        text="before you make it."
                        fontFamily="'Instrument Serif', Georgia, serif"
                        fontWeight="italic 400"
                        color="#d9ff3f"
                        backgroundColor="transparent"
                        speed={0.35}
                        dispersion={0.6}
                        scale={1}
                        mouseTilt
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
                      />
                    </span>
                  </span>
                </h1>
                <p className="hero-sub">
                  Faultline turns a dependency table or a JavaScript/TypeScript repo into a map you can click
                  through. Pick a thing you plan to change and see who depends on it, and by which path.
                </p>
                <div className="hero-ctas">
                  <a className="btn" href="/app/" onClick={() => sounds.click()}>Open Faultline</a>
                  <a className="btn alt" href="/setup" onClick={() => sounds.click()}>Run it on your machine</a>
                </div>
                <p className="hero-fine">Runs in your browser. Read-only. Your uploaded files stay on your machine.</p>
                <div className="hero-legend">
                  <span className="lg-high"><i />HIGH</span>
                  <span className="lg-degraded"><i />DEGRADED</span>
                  <span className="lg-uncertain"><i />UNCERTAIN</span>
                </div>
              </div>
              <div className={`hero-scene${scene === 1 ? ' active' : ' behind'}`}>
                <span className="kicker">How it reads</span>
                <h2 className="hero-title" style={{ marginTop: 22 }}>Map every dependency.</h2>
                <p className="hero-sub">
                  A service table or a JS/TS codebase becomes a graph of what depends on what. It reads files
                  and builds a map in memory. It never runs, installs or builds your code.
                </p>
              </div>
              <div className={`hero-scene${scene === 2 ? ' active' : ' behind'}`}>
                <span className="kicker">How it answers</span>
                <h2 className="hero-title" style={{ marginTop: 22 }}>
                  See the <em style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontWeight: 400, color: 'var(--accent-h)' }}>blast radius.</em>
                </h2>
                <p className="hero-sub">
                  Everything affected lights up: High, Degraded or Uncertain, each with the evidence behind it.
                  It never calls anything safe.
                </p>
                <div className="hero-legend">
                  <span className="lg-high"><i />HIGH</span>
                  <span className="lg-degraded"><i />DEGRADED</span>
                  <span className="lg-uncertain"><i />UNCERTAIN</span>
                </div>
              </div>
              <div className={`hero-scene${scene === 3 ? ' active' : ' behind'}`}>
                <span className="kicker">Run it on your machine</span>
                <h2 className="hero-title" style={{ marginTop: 22 }}>Your code never leaves your machine.</h2>
                <p className="hero-sub">
                  One command scans a folder and opens the map locally. Or download the offline workbench as a
                  single HTML file. No account, no cookies, no analytics.
                </p>
                <div className="hero-ctas">
                  <a className="btn" href="/setup" onClick={() => sounds.click()}>Run it on your machine</a>
                  <a className="btn alt" href="/pricing" onClick={() => sounds.click()}>See pricing</a>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="scrolldown" aria-hidden="true">SCROLL</div>
      </section>
    </div>
  );
}

const WAYS = [
  {
    n: '01',
    title: 'Browser workbench',
    tag: 'Available',
    body: 'Open the app and explore the built-in PS-04 service map or a sample codebase, or load your own snapshot or codegraph.json. Files you load are checked in your browser and are not uploaded.',
    cta: ['Open the workbench', '/app/'],
  },
  {
    n: '02',
    title: 'Scan a public GitHub repo',
    tag: 'Hosted demo',
    body: 'In the workbench, open the Codebase map tab and paste a public github.com URL to get a code map of its JS/TS files. A shared cap on scan attempts keeps the hosted tier free; when it is spent, hosted scanning pauses instead of billing anyone.',
    cta: ['Open the workbench', '/app/'],
  },
  {
    n: '03',
    title: 'Scan a folder on your machine',
    tag: 'Available',
    body: 'One command scans your project and opens the map on 127.0.0.1. Nothing is installed into your project, nothing is uploaded.',
    code: 'npx github:cynox-66/Team-SPD scan .',
    cta: ['Follow the setup', '/setup'],
  },
  {
    n: '04',
    title: 'Use it from your AI tool',
    tag: 'Available',
    body: 'Six read-only tools over MCP: three for the service map, three for a codebase scan. Works with Claude Code, Antigravity, Codex or any MCP client.',
    code: 'npx github:cynox-66/Team-SPD serve',
    cta: ['Follow the setup', '/setup'],
  },
];

function Sections() {
  return (
    <>
      <section className="section" id="ways">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="kicker">Ways to use</span>
            <h2>
              Pick your <em>way in.</em>
            </h2>
          </Reveal>
          <div className="ways">
            {WAYS.map((w, i) => (
              <Reveal key={w.n} delay={i * 0.06}>
                <div className="way">
                  <span className="way-num">{w.n}</span>
                  <div>
                    <h3>
                      {w.title} <span className={`pill-tag${w.tag === 'Available' ? '' : ' off'}`}>{w.tag}</span>
                    </h3>
                    <p>{w.body}</p>
                    {w.code ? <code className="code-inline">{w.code}</code> : null}
                  </div>
                  <a className="btn alt" href={w.cta[1]} onClick={() => sounds.hover()}>{w.cta[0]}</a>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="maps">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="kicker">Two maps</span>
            <h2>
              Two maps, <em>two different questions.</em>
            </h2>
          </Reveal>
          <div className="cards2">
            <Reveal delay={0}>
              <div className="card">
                <h3>Service map</h3>
                <p className="q">What breaks when this service changes?</p>
                <p>
                  Uses the supplied PS-04 table: 60 services, 107 dependencies, 36 practice changes. Pick a
                  change and see which services sit downstream, labelled High, Degraded or Uncertain, with the
                  strongest path and the weakest link.
                </p>
                <p>
                  Labels show simulated risk exposure under stated rules. They are not outage predictions, and
                  an empty result does not mean safe.
                </p>
              </div>
            </Reveal>
            <Reveal delay={0.08}>
              <div className="card">
                <h3>Codebase map</h3>
                <p className="q">What breaks when this file changes?</p>
                <p>
                  Reads JS and TS files and draws who imports whom. Pick a file and see everything that would
                  be touched by changing it, walking the imports backwards.
                </p>
                <p>
                  It is a static import graph. It does not follow dynamic imports, bundler aliases or other
                  languages, and says so in the coverage summary.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section" id="proof">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="kicker">Proof</span>
            <h2>
              See it <em>working.</em>
            </h2>
            <p>
              The live workbench with the built-in PS-04 practice map: a proposed change to one service, its
              20 affected services labelled by risk, and the evidence behind each label.
            </p>
          </Reveal>
          <Reveal>
            <a className="shotwrap" href="/app/">
              <img
                src="/assets/app-service-map.png"
                alt="The Faultline workbench showing the dependency map for a change to service S006, with affected services labelled Degraded or Uncertain and an evidence inspector."
                loading="lazy"
              />
            </a>
          </Reveal>
        </div>
      </section>

      <section className="section" id="limits">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="kicker">Honest limits</span>
            <h2>
              What it will <em>and will not do.</em>
            </h2>
          </Reveal>
          <div className="dodont">
            <Reveal delay={0}>
              <div className="card">
                <h4>Does</h4>
                <ul>
                  <li>Read files and build a map in memory</li>
                  <li>Show every edge and the evidence behind it</li>
                  <li>Work offline as a single HTML file</li>
                  <li>Scan public GitHub repos when hosted scanning is on</li>
                </ul>
              </div>
            </Reveal>
            <Reveal delay={0.08}>
              <div className="card dont">
                <h4>Does not</h4>
                <ul>
                  <li>Run, install or build the code it scans</li>
                  <li>Predict real outages or claim something is safe</li>
                  <li>Send your uploaded files anywhere</li>
                  <li>Scan private repos or read folders from a website</li>
                </ul>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="wrap">
          <Reveal>
            <h2>
              Map it{" "}
              <span className="metal">
                <span className="metal-inner">
                  <span className="metal-base" aria-hidden="true">before you break it.</span>
                  <MetallicPaint
                    text="before you break it."
                    fontFamily="'Instrument Serif', Georgia, serif"
                    fontWeight="italic 400"
                    color="#e4ff7a"
                    backgroundColor="transparent"
                    speed={0.35}
                    dispersion={0.6}
                    scale={1}
                    mouseTilt={false}
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
                  />
                </span>
              </span>
            </h2>
            <p>Free while it is built in the open. No account, no cookies, no analytics.</p>
            <div className="hero-ctas">
              <a className="btn" href="/app/" onClick={() => sounds.click()}>Open Faultline</a>
              <a className="btn alt" href="/setup" onClick={() => sounds.click()}>Run it on your machine</a>
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="footer">
        <div className="wrap">
          <span>Faultline by Team SPD. Read-only: it never executes scanned code, never runs npm install on it, and does not predict outages.</span>
          <nav aria-label="Footer">
            <a href="/">Home</a>
            <a href="/docs">Docs</a>
            <a href="https://github.com/cynox-66/Team-SPD">GitHub</a>
            <a href="https://www.npmjs.com/package/team-spd-faultline">npm</a>
            <a href="/privacy">Privacy</a>
            <a href="/security">Security</a>
          </nav>
        </div>
      </footer>
    </>
  );
}

export default function App() {
  const lenis = useLenis();
  useUnlockAudio();

  // QA/deep-link hook: ?p=0..1 pins the hero scrub (handled in Hero).

  return (
    <>
      <Header />
      <main>
        <Hero />
        <Sections />
      </main>
    </>
  );
}
