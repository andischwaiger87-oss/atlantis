import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowDown, Play, Pause, SlidersHorizontal, X, RotateCcw, Plus, Map, Check } from 'lucide-react';
import { ZONES } from '../data/expedition';
import { advanceTravel, altitudeAt, centerOfZone, zoneAt, clamp, experimentState, DEFAULT_EXPERIMENT } from '../simulation/model';
import WorldRenderer from './WorldRenderer';
import { SourceLink } from './Research';
import { LANDMARKS as landmarks, encounterPosition, landmarkLayout } from '../simulation/landmarks';
export default function ImmersiveExpedition({
  read,
  experiment,
  setExperiment,
  onOpen,
  onMethod,
  blocked,
  destination,
  onGlobal
}) {
  const [travel, setTravel] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(window.innerWidth);
  const [height, setHeight] = useState(window.innerHeight);
  useEffect(() => {
    const resize = () => {
      setViewportWidth(window.innerWidth);
      setHeight(window.innerHeight);
    };
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const travelRef = useRef(0);
  const velocityRef = useRef(0);
  const experimentRef = useRef(experimentState(experiment));
  const controls = useRef({
    held: 0,
    impulse: 0,
    auto: false,
    sign: -1,
    target: null
  });
  const [auto, setAuto] = useState(false);
  const [settings, setSettings] = useState(false);
  const [expandedZone, setExpandedZone] = useState(null);
  const [route, setRoute] = useState(false);
  const [playing, setPlaying] = useState(false);
  const host = useRef(null);
  const sheet = useRef(null);
  const state = experimentState(experiment);
  const zone = ZONES.find(z => z.id === zoneAt(travel));
  const altitude = altitudeAt(travel);
  useEffect(() => {
    experimentRef.current = experimentState(experiment);
  }, [experiment]);
  useEffect(() => {
    if (destination) {
      controls.current.auto = false;
      const model = landmarks.find(a => a.id === destination.model);
      controls.current.target = model ? encounterPosition(model, window.innerWidth) : centerOfZone(destination.id);
      queueMicrotask(() => {
        setAuto(false);
        if (destination.openLab) setSettings(true);
      });
    }
  }, [destination]);
  useEffect(() => {
    if (!settings) return;
    sheet.current.showModal();
  }, [settings]);
  useEffect(() => {
    let frame,
      last = 0;
    const c = controls.current;
    const draw = t => {
      const dt = Math.min((t - last) / 1000 || 0, .05);
      last = t;
      if (!blocked && !route && !settings && !document.hidden) {
        const next = advanceTravel(travelRef.current, velocityRef.current, c, dt);
        velocityRef.current = next.velocity;
        travelRef.current = next.position;
        setTravel(next.position);
      } else {
        velocityRef.current = 0;
        c.held = 0;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [blocked, route, settings]);
  const manual = () => {
    controls.current.auto = false;
    controls.current.target = null;
    setAuto(false);
  };
  useEffect(() => {
    const c = controls.current;
    const stop = () => {
      c.held = 0;
    };
    const key = e => {
      if (blocked || route || settings || e.target.closest('input,select,textarea,button,dialog')) return;
      const dir = ['ArrowUp', 'w', 'W'].includes(e.key) ? 1 : ['ArrowDown', 's', 'S'].includes(e.key) ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      c.auto = false;
      c.target = null;
      setAuto(false);
      c.held = dir;
    };
    const wheel = e => {
      if (blocked || route || settings || e.target.closest('input,button:not(.model-hit),dialog')) return;
      e.preventDefault();
      c.auto = false;
      c.target = null;
      setAuto(false);
      c.impulse = clamp(c.impulse - e.deltaY * .003, -2, 2);
    };
    const el = host.current;
    el.addEventListener('wheel', wheel, {
      passive: false
    });
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', stop);
    window.addEventListener('blur', stop);
    return () => {
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', stop);
      window.removeEventListener('blur', stop);
    };
  }, [blocked, route, settings]);
  useEffect(() => {
    if (!playing || blocked || route || settings || experiment.weeks >= 12) return;
    const timer = setInterval(() => setExperiment(e => ({
      ...e,
      weeks: Math.min(12, Math.round(e.weeks * 10 + 1) / 10)
    })), 150);
    return () => clearInterval(timer);
  }, [playing, blocked, route, settings, experiment.weeks, setExperiment]);
  const moveTo = value => {
    manual();
    controls.current.target = value;
  };
  const touch = useRef(null);
  const dragged = useRef(false);
  const mapDialog = useRef(null);
  useEffect(() => {
    if (route) mapDialog.current.showModal();
  }, [route]);
  return <section ref={host} className="immersive-world" aria-label="Stufenlose Expedition" onPointerDown={e => {
    dragged.current = false;
    if (!e.isPrimary || e.target.closest('button:not(.model-hit),input,select,dialog,a')) return;
    touch.current = e.clientY;
    if (!e.target.closest('.model-hit')) e.currentTarget.setPointerCapture(e.pointerId);
  }} onPointerMove={e => {
    if (touch.current === null || !e.isPrimary || !e.buttons) return;
    if (!dragged.current && Math.abs(e.clientY - touch.current) < 6) return;
    dragged.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    manual();
    controls.current.impulse = clamp((e.clientY - touch.current) * .065, -2, 2);
    touch.current = e.clientY;
  }} onPointerUp={() => {
    touch.current = null;
  }} onPointerCancel={() => {
    touch.current = null;
  }}>
  <WorldRenderer travelRef={travelRef} velocityRef={velocityRef} experimentRef={experimentRef} />
  <div className="world-shade" />
  <div className="expedition-title"><span className="eyebrow">{travel > .09 ? 'AUFSTIEG' : travel < -.09 ? 'TAUCHGANG' : 'DEINE EXPEDITION'}</span><h1>{zone.name}</h1><p>{Math.abs(travel) < .09 ? 'Wähle ein Modell oder starte deine Reise.' : zone.insight}</p></div>
  <div className="landmarks">{landmarks.filter(a => landmarkLayout(a, travel, viewportWidth, height).visible).map(a => {
        const layout = landmarkLayout(a, travel, viewportWidth, height);
        return <button key={a.id} className={'landmark model-hit ' + (a.surface ? 'surface-hit' : '')} style={{
          left: layout.x + '%',
          top: layout.y + '%',
          width: layout.pixels,
          height: layout.pixels,
          opacity: layout.opacity ?? 1
        }} onClick={e => { if (!dragged.current || !e.detail) onOpen(a.id); }} aria-label={a.title + ' erkunden'}><i className="model-target" aria-hidden="true" /><span>{read.includes(a.id) ? <Check size={14} /> : <Plus size={14} />}{a.title}</span></button>;
      })}</div><aside className="depth-control"><output>{Math.abs(altitude) >= 12000 ? (Math.abs(altitude) / 1000).toLocaleString('de-AT', {
          maximumFractionDigits: 0
        }) : Math.abs(altitude).toLocaleString('de-AT', {
          maximumFractionDigits: 0
        })}<small>{Math.abs(altitude) >= 12000 ? 'km' : 'm'} · {altitude > 0 ? 'Höhe' : altitude < 0 ? 'Tiefe' : 'Horizont'}</small></output><input type="range" min="-5" max="5" step=".001" value={travel} aria-label="Höhe und Tiefe stufenlos wählen" aria-valuetext={`${zone.name}, ${Math.round(altitude)} Meter`} onChange={e => {
        manual();
        travelRef.current = Number(e.target.value);
        setTravel(Number(e.target.value));
      }} /><button aria-label="Zonen wählen" onClick={() => {setExpandedZone(null); setRoute(true);}} aria-expanded={route}><Map size={19} /></button></aside>
  {route && <dialog ref={mapDialog} className="experiment-sheet atlas-map" aria-label="Expeditionskarte" onCancel={() => setRoute(false)} onClick={e => {
    if (e.target === e.currentTarget) {
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) setRoute(false);
    }
  }}>
    <div className="sheet-top"><span>EXPEDITION · {read.length} / {landmarks.length} ENTDECKT</span><button aria-label="Karte schließen" onClick={() => setRoute(false)}><X /></button></div>
    <h2>{zone.name}</h2><p>{zone.connection}</p>
    <details><summary>Hintergrund & Quelle</summary><p>{zone.description}</p><SourceLink id={zone.source} /></details>
    <h3>Reiseziel wählen</h3>
    {ZONES.map(z => {
      const entries = landmarks.filter(a => a.zone === z.id);
      const expanded = expandedZone === z.id;
      return <div key={z.id} className="map-zone">
        <button aria-current={zone.id === z.id ? 'location' : undefined} onClick={() => {
          moveTo(centerOfZone(z.id));
          setRoute(false);
        }}>{z.name}<small>{z.range}</small></button>
        <button aria-label={z.name + ' · Modelle'} aria-expanded={expanded} onClick={() => setExpandedZone(expanded ? null : z.id)}>
          {entries.filter(a => read.includes(a.id)).length}/{entries.length} {expanded ? '−' : '+'}
        </button>
        {expanded && entries.map(a => <button key={a.id} onClick={() => {
          moveTo(encounterPosition(a, viewportWidth));
          setRoute(false);
        }}>{read.includes(a.id) ? '✓ ' : ''}{a.title} →</button>)}
      </div>;
    })}
  </dialog>}
  {Math.abs(travel) < .04 && <div className="departure"><button onClick={() => moveTo(1.5)}><ArrowUp size={19} /> Ins Universum</button><button onClick={() => moveTo(-.5)}><ArrowDown size={19} /> In die Tiefsee</button></div>}
  <div className="travel-actions"><button onClick={() => {
        const next = !auto;
        setAuto(next);
        controls.current.auto = next;
        controls.current.target = null;
        controls.current.sign = travel >= 4.9 ? -1 : travel <= -4.9 ? 1 : -1;
      }} aria-label={auto ? "Rundreise pausieren" : "Rundreise starten"} aria-pressed={auto}>{auto ? <Pause size={16} /> : <Play size={16} />}<span>{auto ? 'Reise pausieren' : 'Rundreise'}</span></button><button onClick={() => moveTo(0)} aria-label="Zum Horizont"><RotateCcw size={17} /></button></div>
  <div className="steering">{[1, -1].map(dir => <button key={dir} aria-label={dir === 1 ? 'Aufsteigen – gedrückt halten' : 'Abtauchen – gedrückt halten'} onPointerDown={e => {
        manual();
        controls.current.held = dir;
        e.currentTarget.setPointerCapture(e.pointerId);
      }} onPointerUp={() => {
        controls.current.held = 0;
      }} onPointerCancel={() => {
        controls.current.held = 0;
      }} onKeyDown={e => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          manual();
          controls.current.held = dir;
        }
      }} onKeyUp={() => {
        controls.current.held = 0;
      }} onBlur={() => {
        controls.current.held = 0;
      }}>{dir === 1 ? <ArrowUp /> : <ArrowDown />}</button>)}</div>
  <button className="mobile-climate-entry" onClick={() => setSettings(true)}><SlidersHorizontal size={17} /> Klima erleben <span>Woche {experiment.weeks.toLocaleString("de-AT")} →</span></button><div className="climate-dock"><div className="climate-dock-heading"><button onClick={() => setSettings(true)}><SlidersHorizontal size={15} /><span>Klima erleben · Riff</span></button><span>+{experiment.heat.toLocaleString('de-AT')} °C lokal · Woche {experiment.weeks.toLocaleString("de-AT")}</span></div><div className="climate-timeline"><button aria-label={playing && experiment.weeks < 12 ? 'Versuch pausieren' : 'Versuch abspielen'} onClick={() => {
          if (experiment.weeks >= 12) setExperiment(e => ({
            ...e,
            weeks: 0
          }));
          setPlaying(!playing || experiment.weeks >= 12);
        }}>{playing && experiment.weeks < 12 ? <Pause size={16} /> : <Play size={16} />}</button><input aria-label="Dauer der lokalen Belastung in Wochen" type="range" min="0" max="12" step=".1" value={experiment.weeks} onChange={e => {
          setPlaying(false);
          setExperiment(p => ({
            ...p,
            weeks: Number(e.target.value)
          }));
        }} /><span>12 W</span></div><button className="experiment-caption" onClick={() => {
        moveTo(-.67);
        onOpen('coral-reef');
      }}>{state.title}<span> →</span></button></div>
  <button className="world-method" onClick={onMethod}>Illustrative Welt · Modellversuch</button><span className="gesture-hint">Ziehen · Scrollen · ↑ ↓</span>
  {settings && <dialog ref={sheet} className="experiment-sheet" onCancel={() => setSettings(false)}><div className="sheet-top"><span>KLIMALABOR / LOKALER VERSUCH</span><button aria-label="Schließen" onClick={() => setSettings(false)}><X /></button></div><h2>Was verändert das Leben im Meer?</h2><p>Verändere Wärme, Nährstoffe oder Plastikbelastung. Beobachte die Folgen in der Welt und öffne die Feldnotizen.</p><div className="lab-presets">
    {[[1,4,'Bleicherisiko'],[2,4,'Starke Hitze'],[0,6,'Fangleinen']].map(([heat,weeks,label]) =>
      <button key={label} onClick={() => {
        setPlaying(false);
        setExperiment({heat,weeks,nutrients:0,debris:heat===0});
      }}>{label}</button>)}
    <button onClick={() => {setPlaying(false);setExperiment(DEFAULT_EXPERIMENT);}}>Zurücksetzen</button>
  </div><label>Zusätzliche Wärme <strong>+{experiment.heat.toLocaleString('de-AT')} °C</strong><input type="range" min="0" max="3" step=".1" value={experiment.heat} onChange={e => setExperiment(p => ({
          ...p,
          heat: Number(e.target.value)
        }))} /><small>Über dem örtlichen langjährigen Maximum der Monatsmittel. Keine globale Erwärmungszahl.</small></label><label>Nährstoffeintrag<select value={experiment.nutrients} onChange={e => setExperiment(p => ({
          ...p,
          nutrients: Number(e.target.value)
        }))}><option value="0">Kein zusätzlicher Eintrag</option><option value="1">Erhöht</option><option value="2">Hoch</option></select></label><label className="debris-setting"><input type="checkbox" checked={!!experiment.debris} onChange={e => setExperiment(p => ({
          ...p,
          debris: e.target.checked
        }))} /> Treibende Leinen / Fanggeräte</label><label className="sheet-duration">Dauer · Woche {experiment.weeks.toLocaleString("de-AT")}<input aria-label="Versuchsdauer in Wochen" type="range" min="0" max="12" step=".1" value={experiment.weeks} onChange={e => setExperiment(p => ({
          ...p,
          weeks: Number(e.target.value)
        }))} /></label><div className="causal-chain">{experiment.debris ? 'Treibende Leinen → Verhedderung → eingeschränkte Flossenbewegung' : experiment.nutrients ? 'Nährstoffe → mehr Algen → weniger Licht → Sauerstoffverbrauch beim Abbau' : 'Wärme × Dauer → Hitzestress → Bleiche → mögliche Riffschäden'}</div><p>{state.dhw.toLocaleString('de-AT', {
          maximumFractionDigits: 1
        })} °C-Wochen · {state.title}</p><details className="reef-outlook">
    <summary>2 bis 12 Wochen vergleichen</summary>
    {[2,4,8,12].map(weeks => {
      const result = experimentState({...experiment,weeks});
      return <button key={weeks} aria-pressed={experiment.weeks===weeks} onClick={() => {
        setPlaying(false);
        setExperiment(p => ({...p,weeks}));
      }}>
        <span>{weeks} Wochen</span><i><b style={{width: result.dhw / 36 * 100 + '%'}} /></i>
        <span>{result.dhw.toLocaleString('de-AT')} °C-Wo.</span>
      </button>;
    })}
    <p>{state.description}</p>
    <p>Bei gleicher Zusatzwärme steigt die Belastung ab +1 °C mit jeder Woche. Eine gebleichte Koralle lebt zunächst noch. Sie hat Algen verloren, die sie mit Energie versorgen.</p>
    <SourceLink id="heatwatch" /> · <a href="https://oceanservice.noaa.gov/facts/coral_bleach.html" target="_blank" rel="noreferrer">NOAA · Korallenbleiche ↗</a>
  </details><button className="primary-button" onClick={() => {
        moveTo(landmarks.find(a => a.id === (experiment.debris ? 'sea-turtle' : 'coral-reef')).travel);
        setSettings(false);
      }}>{experiment.debris ? "Zur Schildkröte" : "Zum Korallenriff"} <ArrowDown size={17} /></button><details><summary>Wie wird das berechnet?</summary><p>Vereinfachter Versuch mit konstanter Überwärmung und unbelastetem Start. Ab +1 °C wird die Überwärmung mit der Dauer (maximal 12 Wochen) multipliziert. NOAA beschreibt ab 4 °C-Wochen Bleicherisiko und ab 8 verbreitete Bleiche mit wahrscheinlichem Absterben empfindlicher Korallen. Individuelle Bestände werden nicht berechnet.</p><SourceLink id="heatwatch" /><p>Die Trübung veranschaulicht Nährstoffbelastung. Ihre Stärke und zeitliche Entwicklung sind gestalterisch gewählt, keine Vorhersage einer Algenkonzentration.</p><SourceLink id="nutrients" /><p>Die Leinen und die eingeschränkte Flossenbewegung zeigen eine mögliche Verhedderung. Ihre Zunahme im Versuch ist illustrativ, keine zeitliche Schadensprognose. Die Schildkröte erhält keine aus Temperatur abgeleitete Krankheitsdiagnose.</p><SourceLink id="turtle" /></details><button className="global-link" onClick={() => {
        setSettings(false);
        onGlobal();
      }}>Globale Klimapfade & Messdaten →</button></dialog>}
 </section>;
}
