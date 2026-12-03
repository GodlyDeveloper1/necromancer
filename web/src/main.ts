import './styles/main.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { parseGitHubUrl } from './url';
import { downloadKiro } from './zip';

gsap.registerPlugin(ScrollTrigger);

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEMO = 'https://github.com/monkeecreate/jquery.simpleWeather';
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;

// ---------------------------------------------------------------- types
type Severity = 'fatal' | 'grave' | 'haunting';
interface Finding { ruleId: string; severity: Severity; title: string; file: string; line: number; evidence: string; cure: string; diedOn?: string }
interface Autopsy { meta: { name: string }; findings: Finding[]; causeOfDeath: Finding | null; vitality: number; epitaph: string; counts: Record<Severity, number> }
interface SoulEntry { kind: string; name: string; file: string; options: Record<string, string>; payloads: Record<string, string[]> }
interface Soul { entries: SoulEntry[]; dom: { classes: string[]; ids: string[] } }
interface Result { repo: { owner: string; repo: string; url: string }; autopsy: Autopsy; soul: Soul; files: Record<string, string> }

// ---------------------------------------------------------------- ECG
const W = 1200;
const MID = 100;
const N = 241;
const ecgWrap = $('.ecg');
const ecgLine = $('.ecg__line') as unknown as SVGPolylineElement;
const ecgDot = $('.ecg__dot') as unknown as SVGCircleElement;

function flat(i: number): number {
  return MID + Math.sin(i * 0.9) * 0.8;
}
/** Repeating PQRST complex, period 60 samples. */
function beat(i: number): number {
  const t = i % 60;
  if (t >= 10 && t < 16) return MID - Math.sin(((t - 10) / 6) * Math.PI) * 12; // P
  if (t === 20) return MID + 14; // Q
  if (t === 22) return MID - 88; // R
  if (t === 24) return MID + 38; // S
  if (t >= 32 && t < 42) return MID - Math.sin(((t - 32) / 10) * Math.PI) * 22; // T
  return MID;
}
const ys = Array.from({ length: N }, (_, i) => flat(i));
function drawEcg(): void {
  ecgLine.setAttribute('points', ys.map((y, i) => `${((i / (N - 1)) * W).toFixed(1)},${y.toFixed(1)}`).join(' '));
}
drawEcg();

let dotTween: gsap.core.Tween | null = null;
function runDot(alive: boolean): void {
  dotTween?.kill();
  if (REDUCED) return;
  const p = { x: 0 };
  dotTween = gsap.to(p, {
    x: N - 1, duration: alive ? 2.4 : 6, ease: 'none', repeat: -1,
    onUpdate: () => {
      const i = Math.round(p.x);
      ecgDot.setAttribute('cx', String((i / (N - 1)) * W));
      ecgDot.setAttribute('cy', String(ys[i]));
    },
  });
}
runDot(false);

function setAlive(alive: boolean): void {
  const target = Array.from({ length: N }, (_, i) => (alive ? beat(i) : flat(i)));
  ecgWrap.classList.toggle('is-alive', alive);
  if (REDUCED) {
    target.forEach((y, i) => (ys[i] = y));
    drawEcg();
    return;
  }
  const from = [...ys];
  const s = { t: 0 };
  gsap.to(s, {
    t: 1, duration: 1.1, ease: 'power3.out',
    onUpdate: () => {
      for (let i = 0; i < N; i++) {
        const k = gsap.utils.clamp(0, 1, s.t * 1.6 - (i / N) * 0.6); // sweep left to right
        ys[i] = from[i] + (target[i] - from[i]) * k;
      }
      drawEcg();
    },
    onComplete: () => { target.forEach((y, i) => (ys[i] = y)); drawEcg(); },
  });
  runDot(alive);
}

// ---------------------------------------------------------------- marquee
const DEAD = ['YQL † 2019', 'Google Feed API † 2016', 'Parse † 2017', 'Flash † 2020', 'Freebase † 2016', 'Twitter API v1 † 2013', 'Google Maps v2 † 2013', 'Bower † retired', 'Gulp 3 † rejected'];
const track = $('.marquee__track');
track.innerHTML = [...DEAD, ...DEAD].map((d) => `<span>${d}</span><span aria-hidden="true">✝</span>`).join('');
if (!REDUCED) gsap.to(track, { xPercent: -50, duration: 38, ease: 'none', repeat: -1 });

// ---------------------------------------------------------------- lantern
const lantern = $('.lantern');
$('.lantern__text').textContent = Array(14).fill('here lies code nobody wrote a spec for').join(' · ');
if (!REDUCED && window.matchMedia('(hover: hover)').matches) {
  window.addEventListener('pointermove', (e) => {
    if (e.clientX < 2 && e.clientY < 2) return;
    lantern.style.clipPath = `circle(120px at ${e.clientX}px ${e.clientY}px)`;
  });
  document.addEventListener('pointerleave', () => (lantern.style.clipPath = 'circle(0px at 50% 50%)'));
}

// ---------------------------------------------------------------- hero + story motion
if (!REDUCED) {
  gsap.from('.hero__title .line', { yPercent: 105, duration: 0.9, ease: 'power3.out', stagger: 0.09 });
  gsap.from('.hero__kicker, .dig', { y: 24, opacity: 0, duration: 0.7, ease: 'power3.out', delay: 0.45, stagger: 0.1 });
  gsap.utils.toArray<HTMLElement>('.story').forEach((s) => {
    gsap.from(s.querySelectorAll('.story__n, .story__h, .story__p, .story__specimen'), {
      y: 80, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08,
      scrollTrigger: { trigger: s, start: 'top 75%' },
    });
    gsap.to(s.querySelector('.story__n'), { yPercent: -40, ease: 'none', scrollTrigger: { trigger: s, scrub: true } });
  });
  gsap.from('.power__steps li', { x: -60, opacity: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08, scrollTrigger: { trigger: '.power', start: 'top 70%' } });
}

// ---------------------------------------------------------------- helpers
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const GLYPH: Record<Severity, string> = { fatal: '✝', grave: '⚠', haunting: '~' };

interface Group { ruleId: string; severity: Severity; title: string; cure: string; diedOn?: string; hits: Finding[] }
function group(findings: Finding[]): Group[] {
  const m = new Map<string, Group>();
  for (const f of findings) {
    const g = m.get(f.ruleId) ?? { ruleId: f.ruleId, severity: f.severity, title: f.title, cure: f.cure, diedOn: f.diedOn, hits: [] };
    g.hits.push(f);
    m.set(f.ruleId, g);
  }
  const rank = { fatal: 0, grave: 1, haunting: 2 };
  return [...m.values()].sort((a, b) => rank[a.severity] - rank[b.severity] || a.ruleId.localeCompare(b.ruleId));
}

// ---------------------------------------------------------------- render results
function render(r: Result): void {
  const a = r.autopsy;
  const section = $('#results');
  section.hidden = false;

  $('#epitaph').textContent = a.epitaph;
  const vital = $('#vitality');
  $('#counts').innerHTML = (['fatal', 'grave', 'haunting'] as const)
    .map((s) => `<div class="count count--${s}"><b>${a.counts[s]}</b>${GLYPH[s]} ${s}</div>`).join('');
  const c = a.causeOfDeath;
  $('#cause').innerHTML = c ? `${esc(c.title)}${c.diedOn ? ` <br><small>${esc(c.diedOn)}</small>` : ''}<br><code>${esc(c.file)}:${c.line}</code>` : 'Undetermined. It may not be dead.';

  // graves: one per rule
  const groups = group(a.findings);
  $('#graves').innerHTML = groups.length
    ? groups.map((g) => {
        const first = g.hits[0];
        return `<article class="grave grave--${g.severity}">
          <p class="grave__sev">${GLYPH[g.severity]} ${g.severity}</p>
          <h4 class="grave__title">${esc(g.title)}</h4>
          ${g.diedOn ? `<p class="grave__date">† ${esc(g.diedOn)}</p>` : ''}
          <p class="grave__where">${esc(first.file)}:${first.line}${g.hits.length > 1 ? ` +${g.hits.length - 1} more` : ''}</p>
          <p class="grave__ev">${esc(first.evidence)}</p>
          <p class="grave__cure"><b>Cure</b> ${esc(g.cure)}</p>
        </article>`;
      }).join('')
    : '<p class="graves__more">No graves. This repo might just be sleeping.</p>';

  // soul
  const soul = r.soul;
  const entries = soul.entries.map((e) => {
    const opts = Object.keys(e.options).sort().map((k) => `<span class="tag">${esc(k)} = ${esc(e.options[k] || "''")}</span>`).join('');
    const pays = Object.keys(e.payloads).sort().map((p) => `<p class="soul__group">payload · ${esc(p)} · ${e.payloads[p].length} fields</p><div class="soul__tags">${e.payloads[p].map((f) => `<span class="tag">${esc(f)}</span>`).join('')}</div>`).join('');
    return `<div class="soul__entry"><p class="soul__name">${esc(e.name)} <small>(${esc(e.kind)}, ${esc(e.file)})</small></p>${opts ? `<p class="soul__group">options</p><div class="soul__tags">${opts}</div>` : ''}${pays}</div>`;
  }).join('');
  const dom = soul.dom.classes.length || soul.dom.ids.length
    ? `<p class="soul__group">DOM</p><div class="soul__tags">${[...soul.dom.classes.map((x) => `.${x}`), ...soul.dom.ids.map((x) => `#${x}`)].map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : '';
  $('#soul').innerHTML = entries + dom || '<p>No public contract detected automatically. Kiro will help you write it down.</p>';

  // files
  const ORDER = ['NECROMANCER.md', '.kiro/specs/resurrection/requirements.md', '.kiro/specs/resurrection/design.md', '.kiro/specs/resurrection/tasks.md', '.kiro/steering/soul.md'];
  const rank = (p: string) => (ORDER.indexOf(p) === -1 ? ORDER.length : ORDER.indexOf(p));
  const paths = Object.keys(r.files).sort((x, y) => rank(x) - rank(y) || x.localeCompare(y));
  const tree = $('#tree');
  tree.innerHTML = paths.map((p, i) => `<li><button role="tab" type="button" data-path="${esc(p)}" aria-selected="${i === 0}">${esc(p)}</button></li>`).join('');
  const show = (p: string) => {
    tree.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.path === p)));
    $('#viewer').textContent = r.files[p];
  };
  tree.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b?.dataset.path) show(b.dataset.path);
  };
  show(paths[0]);
  $('#download').onclick = () => void downloadKiro(r.files, r.repo.repo);

  // motion
  setAlive(true);
  const v = { n: 100 };
  if (REDUCED) vital.textContent = String(a.vitality);
  else gsap.to(v, { n: a.vitality, duration: 1.6, ease: 'power3.out', onUpdate: () => (vital.textContent = String(Math.round(v.n))) });

  section.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
  if (!REDUCED) {
    ScrollTrigger.refresh();
    gsap.from('.cert', { y: 60, opacity: 0, duration: 0.8, ease: 'power3.out' });
    ScrollTrigger.batch('.grave', {
      start: 'top 92%',
      onEnter: (els) => gsap.fromTo(els, { y: 120, rotate: () => gsap.utils.random(-6, 6), opacity: 0 }, { y: 0, rotate: 0, opacity: 1, duration: 0.8, ease: 'power3.out', stagger: 0.07 }),
    });
    gsap.from('.soul .tag', { y: 40, opacity: 0, duration: 0.5, ease: 'power3.out', stagger: 0.015, scrollTrigger: { trigger: '.soulblock', start: 'top 75%' } });
    gsap.from('.tree li', { yPercent: 100, opacity: 0, duration: 0.4, ease: 'power3.out', stagger: 0.04, scrollTrigger: { trigger: '.exhumed', start: 'top 80%' } });
  }
}

// ---------------------------------------------------------------- form
const form = $('#dig') as HTMLFormElement;
const input = $('#dig-url') as HTMLInputElement;
const go = form.querySelector('.dig__go') as HTMLButtonElement;
const msg = $('#dig-msg');
const LINES = ['Opening the coffin…', 'Reading the grimoire…', 'Dating the time of death…', 'Weighing the soul…', 'Writing the specs it never had…'];

function say(text: string, error = false): void {
  msg.textContent = text;
  msg.classList.toggle('is-error', error);
}

async function dig(raw: string): Promise<void> {
  const ref = parseGitHubUrl(raw);
  if (!ref) {
    say('Nothing buried here. Paste a public https://github.com/owner/repo URL.', true);
    if (!REDUCED) { form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); }
    return;
  }
  input.value = ref.url;
  go.disabled = true;
  let i = 0;
  say(LINES[0]);
  const ticker = setInterval(() => say(LINES[++i % LINES.length]), 1400);
  try {
    const res = await fetch(`/api/autopsy?url=${encodeURIComponent(ref.url)}`);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
    history.replaceState(null, '', `?repo=${ref.owner}/${ref.repo}`);
    say(`It is ready to live. ${Object.keys(body.files).length} files exhumed.`);
    render(body as Result);
  } catch (err) {
    say(err instanceof Error ? err.message : 'The crypt is busy. Try again in a minute.', true);
  } finally {
    clearInterval(ticker);
    go.disabled = false;
  }
}

form.addEventListener('submit', (e) => { e.preventDefault(); void dig(input.value); });
$('#demo-corpse').addEventListener('click', () => { input.value = DEMO; void dig(DEMO); });

const deep = new URLSearchParams(location.search).get('repo');
if (deep) { input.value = deep; void dig(deep); }
