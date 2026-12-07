import { useEffect, useRef, useState } from 'react';

// "How it works" told as a scroll story: a Worli glass jar is filled at the farm, tested,
// chilled overnight, sealed and left at the door. Scroll position drives CSS variables.
const STEPS = [
  ['At the farm', 'Milked in the morning from our own desi cows, poured straight into glass'],
  ['Tested', 'Every batch is checked before it leaves the farm'],
  ['Chilled overnight', 'Kept cold through the night. No powder, no preservatives'],
  ['Sealed and labelled', 'Capped and labelled, so you know which farm and which day'],
  ['At your door', 'On your doorstep before 7 AM. The rider takes back yesterday’s bottle'],
];
// Start of each step on the 0–1 scroll range.
const AT = [0, 0.3, 0.45, 0.65, 0.82];
const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));

export default function JarStory() {
  const ref = useRef(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const el = ref.current;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const p = seg(-r.top, 0, r.height - window.innerHeight);
      const v = {
        in: seg(p, 0, 0.1), // jar slides in
        pour: seg(p, 0.1, 0.28), // milk fills the jar
        scan: seg(p, 0.31, 0.43), // test line sweeps down
        navy: seg(p, 0.46, 0.54) - seg(p, 0.8, 0.88), // night floods in, dawn washes it out
        frost: seg(p, 0.52, 0.62) - seg(p, 0.84, 0.9),
        cap: seg(p, 0.65, 0.71),
        label: seg(p, 0.72, 0.78),
        dawn: seg(p, 0.84, 0.94),
      };
      for (const k in v) el.style.setProperty(`--${k}`, v[k].toFixed(3));
      setStep(AT.findLastIndex((a) => p >= a));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(frame); };
  }, []);

  return (
    <section className="story" id="how" ref={ref}>
      <div className="story-stage">
        <div className="story-copy">
          <h2>How it reaches you</h2>
          <ol>
            {STEPS.map(([t, d], i) => (
              <li key={t} className={i === step ? 'on' : i < step ? 'done' : ''}>
                <span className="story-n num">0{i + 1}</span>
                <div><h3>{t}</h3><p>{d}</p></div>
              </li>
            ))}
          </ol>
        </div>
        <Scene />
      </div>
    </section>
  );
}

function Scene() {
  return (
    <svg className="story-art" viewBox="0 0 600 600" role="img" aria-label="A glass milk jar being filled, sealed and delivered">
      <defs>
        <clipPath id="jar-inside"><path d="M252 178h96v34c0 10 44 22 44 52v232c0 18-12 28-30 28H238c-18 0-30-10-30-28V264c0-30 44-42 44-52z" /></clipPath>
        <clipPath id="stage"><rect width="600" height="600" rx="24" /></clipPath>
      </defs>
      <g clipPath="url(#stage)">
        <rect width="600" height="600" fill="#f6f1e7" />
        {/* Dawn tint behind the doorstep */}
        <rect width="600" height="600" fill="#f3dcc0" className="s-dawn" />

        {/* Ink farm sketch */}
        <g className="s-farm" fill="none" stroke="#2a2620" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M0 470c80-18 160-22 240-12M360 458c80-12 160-8 240 8" />
          <path d="M36 470V404l46-34 46 34v66M60 470v-34h44v34M56 404h52" />
          <path d="M478 466c-2-60 2-96 4-120M470 360c-30-4-50-26-40-52 8-22 34-26 46-16 6-24 40-30 54-10 22-6 40 18 28 40 18 14 6 44-20 40-10 14-40 14-50 0" />
          <path d="M150 470c4-30 26-48 48-48s44 18 48 48" />
          <path d="M160 444h76M168 430h60" />
          <path d="M390 470v-30c0-6 4-10 10-10h12c6 0 10 4 10 10v30M396 430v-8h20v8M430 470v-24c0-6 4-8 8-8h10c4 0 8 2 8 8v24" />
          <circle cx="520" cy="110" r="22" className="s-sun-sketch" />
        </g>

        {/* Doorstep for the last step */}
        <g className="s-door" fill="none" stroke="#2a2620" strokeWidth="1.6" strokeLinecap="round">
          <path d="M60 530V90h170v440M76 530V106h138v424" />
          <circle cx="196" cy="330" r="5" />
          <path d="M20 530h560M40 552h520" />
          <path d="M470 150a40 40 0 0 1 80 0" stroke="#c2652a" strokeWidth="2" />
          <path d="M510 90v-18M548 112l14-10M472 112l-14-10" stroke="#c2652a" strokeWidth="2" />
        </g>

        {/* Night: navy paint floods down from the drip band */}
        <g className="s-night">
          <rect width="600" height="600" fill="#101b52" />
          <circle cx="470" cy="120" r="30" fill="#f6f1e7" />
          <circle cx="484" cy="110" r="28" fill="#101b52" />
          <g fill="#f6f1e7" opacity=".7"><circle cx="90" cy="90" r="2" /><circle cx="160" cy="150" r="1.5" /><circle cx="380" cy="70" r="1.5" /><circle cx="540" cy="220" r="2" /><circle cx="60" cy="260" r="1.5" /></g>
        </g>
        <path className="s-drip" fill="#101b52" d="M0 0h600v34c-14 0-16 22-30 22s-12-30-34-30-14 52-34 52-14-40-36-40-12 18-30 18-16-26-36-26-12 66-34 66-14-56-36-56-14 24-32 24-18-30-38-30-12 44-32 44-16-36-34-36-16 20-36 20-16-30-34-30-14 58-34 58-14-48-34-48-14 22-30 22-16-28-36-28-16 12-34 12V0z" />

        {/* The jar */}
        <g className="s-jar">
          <ellipse cx="300" cy="528" rx="104" ry="10" fill="#1f1b16" opacity=".12" />
          {/* Milk can pouring */}
          <g transform="translate(-92 0)"><g className="s-can">
            <path d="M408 40l70-20 26 92-70 20z" fill="#cfd3d8" stroke="#2a2620" strokeWidth="1.6" />
            <path d="M408 40l-26 16 20 74 32-6" fill="#b9bec5" stroke="#2a2620" strokeWidth="1.6" />
            <path d="M420 66l60-17M428 96l60-17" stroke="#2a2620" strokeWidth="1.2" opacity=".5" />
          </g></g>
          <rect className="s-stream" x="292" y="62" width="16" height="460" rx="8" fill="#fffdf7" />
          <g clipPath="url(#jar-inside)">
            <g className="s-milk">
              <rect x="190" y="0" width="220" height="600" fill="#fffdf7" />
              <ellipse cx="300" cy="0" rx="110" ry="6" fill="#f1e9d6" />
            </g>
            <rect className="s-scan" x="190" y="0" width="220" height="3" fill="#2f6b3f" />
          </g>
          <path d="M252 178h96v34c0 10 44 22 44 52v232c0 18-12 28-30 28H238c-18 0-30-10-30-28V264c0-30 44-42 44-52z" fill="rgba(255,255,255,.18)" stroke="#2a2620" strokeWidth="2" />
          <path d="M224 290v170" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".7" />
          <rect x="244" y="166" width="112" height="16" rx="6" fill="rgba(255,255,255,.3)" stroke="#2a2620" strokeWidth="2" />
          <g className="s-frost" fill="#fff">
            <circle cx="238" cy="330" r="3" /><circle cx="364" cy="300" r="2.5" /><circle cx="352" cy="420" r="3" /><circle cx="246" cy="450" r="2" /><circle cx="372" cy="380" r="2" />
          </g>
          <g className="s-cap">
            <rect x="240" y="140" width="120" height="32" rx="8" fill="#f6f1e7" stroke="#2a2620" strokeWidth="2" />
            <path d="M256 140v32M272 140v32M288 140v32M304 140v32M320 140v32M336 140v32" stroke="#2a2620" strokeWidth="1" opacity=".3" />
          </g>
          <g className="s-label">
            <circle cx="300" cy="360" r="62" fill="#fff" stroke="#101b52" strokeWidth="3" />
            <image href="/img/logo.webp" x="246" y="320" width="108" height="80" preserveAspectRatio="xMidYMid meet" />
          </g>
        </g>
      </g>
    </svg>
  );
}
