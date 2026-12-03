import './styles/main.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { parseGitHubUrl } from './url';
import { downloadKiro } from './zip';

gsap.registerPlugin(ScrollTrigger);

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEMO = 'https://github.com/monkeecreate/jquery.simpleWeather';
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// ---------------------------------------------------------------- types
type Severity = 'fatal' | 'grave' | 'haunting';
interface Finding { ruleId: string; severity: Severity; title: string; file: string; line: number; evidence: string; cure: string; diedOn?: string }
interface Autopsy { meta: { name: string }; findings: Finding[]; causeOfDeath: Finding | null; vitality: number; epitaph: string; counts: Record<Severity, number> }
interface SoulEntry { kind: string; name: string; file: string; options: Record<string, string>; payloads: Record<string, string[]> }
interface Soul { entries: SoulEntry[]; dom: { classes: string[]; ids: string[] } }
interface Result { repo: { owner: string; repo: string; url: string }; autopsy: Autopsy; soul: Soul; files: Record<string, string> }

// ---------------------------------------------------------------- ECG inside the arch
const W = 600, MID = 80, N = 181;
const arch = $('.arch');
const ecgLine = $('.ecg__line') as unknown as SVGPolylineElement;
const ecgDot = $('.ecg__dot') as unknown as SVGCircleElement;
const flat = (i: number) => MID + Math.sin(i * 0.8) * 0.7;
function beat(i: number): number {
  const t = i % 60;
  if (t >= 10 && t < 16) return MID - Math.sin(((t - 10) / 6) * Math.PI) * 9;
  if (t === 20) return MID + 10;
  if (t === 22) return MID - 66;
  if (t === 24) return MID + 28;
  if (t >= 32 && t < 42) return MID - Math.sin(((t - 32) / 10) * Math.PI) * 16;
  return MID;
}
const ys = Array.from({ length: N }, (_, i) => flat(i));
const draw = () => ecgLine.setAttribute('points', ys.map((y, i) => `${((i / (N - 1)) * W).toFixed(1)},${y.toFixed(1)}`).join(' '));
draw();

let dotTween: gsap.core.Tween | null = null;
function runDot(alive: boolean): void {
  dotTween?.kill();
  if (REDUCED) return;
  const p = { x: 0 };
  dotTween = gsap.to(p, {
    x: N - 1, duration: alive ? 2.2 : 5.5, ease: 'none', repeat: -1,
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
  arch.classList.toggle('is-alive', alive);
  $('#status').textContent = alive ? 'Pulse restored · spec written' : 'No pulse detected';
  if (REDUCED) { target.forEach((y, i) => (ys[i] = y)); draw(); return; }
  const from = [...ys];
  const s = { t: 0 };
  gsap.to(s, {
    t: 1, duration: 1.2, ease: 'power3.out',
    onUpdate: () => {
      for (let i = 0; i < N; i++) ys[i] = from[i] + (target[i] - from[i]) * gsap.utils.clamp(0, 1, s.t * 1.6 - (i / N) * 0.6);
      draw();
    },
  });
  runDot(alive);
}

// ---------------------------------------------------------------- intro motion
function splitWords(el: HTMLElement): void {
  el.innerHTML = el.innerHTML.replace(/(<em>.*?<\/em>|[^\s<]+)/g, '<span>$1</span>');
}
document.querySelectorAll<HTMLElement>('.hero__title .split').forEach(splitWords);

if (!REDUCED) {
  const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
  tl.from('.hero .eyebrow', { y: 16, opacity: 0, duration: 0.6 })
    .from('.hero__title .split > span', { yPercent: 110, duration: 1, stagger: 0.06 }, '-=0.3')
    .from('.hero__sub', { y: 20, opacity: 0, duration: 0.7 }, '-=0.6');

  const archPath = document.querySelector('.arch__path') as SVGPathElement;
  const len = archPath.getTotalLength();
  gsap.set(archPath, { strokeDasharray: len, strokeDashoffset: len });
  tl.to(archPath, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }, '-=0.5')
    .from('.arch__inner > *', { y: 24, opacity: 0, duration: 0.6, stagger: 0.07 }, '-=1.1');

  gsap.utils.toArray<HTMLElement>('.stats__num').forEach((el) => {
    const end = Number(el.dataset.count ?? 0);
    const o = { v: 0 };
    gsap.to(o, { v: end, duration: 1.4, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%' }, onUpdate: () => (el.textContent = String(Math.round(o.v))) });
  });
  gsap.from('.stats li', { y: 30, opacity: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: '.stats', start: 'top 90%' } });

  gsap.utils.toArray<HTMLElement>('.reveal').forEach((el) => {
    if (el.closest('.hero')) return;
    gsap.from(el, { y: 60, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
  gsap.from('.step__viz > *', {
    x: -16, opacity: 0, duration: 0.45, stagger: 0.04, ease: 'power2.out',
    scrollTrigger: { trigger: '.steps', start: 'top 70%' },
  });
  gsap.from('.codecard__body', { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'power3.inOut', scrollTrigger: { trigger: '.codecard', start: 'top 80%' } });
}

// ---------------------------------------------------------------- marquee
const DEAD = ['Yahoo YQL 2019', 'Google Feed API 2016', 'Parse 2017', 'Flash 2020', 'Freebase 2016', 'Twitter API v1 2013', 'Google Maps v2 2013', 'Bower', 'Gulp 3'];
const track = $('.marquee__track');
track.innerHTML = [...DEAD, ...DEAD].map((d) => `<span>${d}</span><span class="x">✝</span>`).join('');
if (!REDUCED) gsap.to(track, { xPercent: -50, duration: 40, ease: 'none', repeat: -1 });

// ---------------------------------------------------------------- results
const SEV_LABEL: Record<Severity, string> = { fatal: 'Fatal', grave: 'Grave', haunting: 'Haunt' };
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

function countUp(el: HTMLElement, to: number, from = 0): void {
  if (REDUCED) { el.textContent = String(to); return; }
  const o = { v: from };
  gsap.to(o, { v: to, duration: 1.4, ease: 'power3.out', onUpdate: () => (el.textContent = String(Math.round(o.v))) });
}

function render(r: Result): void {
  const a = r.autopsy;
  const section = $('#results');
  section.hidden = false;

  $('#epitaph').textContent = a.epitaph;
  $('#arch-name').textContent = a.meta.name;
  const years = /(\d{4})–(\d{4})/.exec(a.epitaph);
  const cause0 = a.causeOfDeath;
  $('#arch-dates').textContent = [years ? `${years[1]} – ${years[2]}` : '', cause0 ? `died of ${cause0.ruleId}` : 'no fatal cause'].filter(Boolean).join(' · ');

  // ring gauge
  const ring = $('.ring');
  ring.classList.toggle('is-high', a.vitality >= 60);
  const C = 540.35;
  const bar = document.querySelector('.ring__bar') as SVGCircleElement;
  const offset = C * (1 - Math.max(a.vitality, 1.5) / 100);
  if (REDUCED) bar.style.strokeDashoffset = String(offset);
  else gsap.fromTo(bar, { strokeDashoffset: C }, { strokeDashoffset: offset, duration: 1.6, ease: 'power3.out', delay: 0.2 });
  countUp($('#vitality'), a.vitality, 100);

  // cause
  const c = a.causeOfDeath;
  $('#cause-title').textContent = c ? c.title : 'Undetermined';
  $('#cause-meta').innerHTML = c ? `${c.diedOn ? `<b>† ${esc(c.diedOn)}</b> · ` : ''}${esc(c.file)}:${c.line}` : 'No fatal finding. It may only be sleeping.';
  $('#cause-code').textContent = c ? c.evidence : '';
  $('#cause-code').hidden = !c;

  countUp($('#n-fatal'), a.counts.fatal);
  countUp($('#n-grave'), a.counts.grave);
  countUp($('#n-haunt'), a.counts.haunting);

  // findings
  const groups = group(a.findings);
  $('#findings').innerHTML = groups.length
    ? groups.map((g) => `<li class="finding finding--${g.severity}">
        <span class="finding__sev">${SEV_LABEL[g.severity]}</span>
        <span class="finding__title">${esc(g.title)}</span>
        <span class="finding__where">${esc(g.hits[0].file)}:${g.hits[0].line}${g.hits.length > 1 ? `  +${g.hits.length - 1} more` : ''}${g.diedOn ? `  · † ${esc(g.diedOn)}` : ''}</span>
        <span class="finding__cure"><b>Cure</b> ${esc(g.cure)}</span>
      </li>`).join('')
    : '<li class="finding"><span class="finding__title">No findings.</span></li>';

  // soul
  const soul = r.soul;
  const entries = soul.entries.map((e) => {
    const opts = Object.keys(e.options).sort().map((k) => `<span class="chip chip--opt">${esc(k)}${e.options[k] && e.options[k] !== 'function' ? ` = ${esc(e.options[k])}` : ''}</span>`).join('');
    const pays = Object.keys(e.payloads).sort().map((p) => `<p class="soul__group">${esc(p)} · ${e.payloads[p].length} fields</p><div class="chips">${e.payloads[p].map((f) => `<span class="chip">${esc(f)}</span>`).join('')}</div>`).join('');
    return `<div class="soul__entry"><p class="soul__name">${esc(e.name)} <small>${esc(e.kind)} · ${esc(e.file)}</small></p>${opts ? `<p class="soul__group">options</p><div class="chips">${opts}</div>` : ''}${pays}</div>`;
  }).join('');
  const dom = soul.dom.classes.length || soul.dom.ids.length
    ? `<p class="soul__group">DOM</p><div class="chips">${[...soul.dom.classes.map((x) => `.${x}`), ...soul.dom.ids.map((x) => `#${x}`)].map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : '';
  $('#soul').innerHTML = entries + dom || '<p class="tile__hint">No public contract detected automatically. Kiro will help you write it down.</p>';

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

  setAlive(true);
  section.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
  if (!REDUCED) {
    ScrollTrigger.refresh();
    gsap.from('.results .section-head', { y: 30, opacity: 0, duration: 0.8, ease: 'power3.out' });
    gsap.from('.bento .tile', { y: 50, opacity: 0, scale: 0.98, duration: 0.8, ease: 'power3.out', stagger: 0.07, delay: 0.15 });
    ScrollTrigger.batch('.finding', { start: 'top 95%', onEnter: (els) => gsap.from(els, { x: -24, opacity: 0, duration: 0.5, stagger: 0.05, ease: 'power3.out' }) });
    gsap.from('#soul .chip', { scale: 0.6, opacity: 0, duration: 0.35, stagger: 0.012, ease: 'back.out(2)', scrollTrigger: { trigger: '.tile--soul', start: 'top 80%' } });
  }
}

// ---------------------------------------------------------------- form
const form = $('#dig-form') as HTMLFormElement;
const input = $('#dig-url') as HTMLInputElement;
const go = form.querySelector('.dig__go') as HTMLButtonElement;
const msg = $('#dig-msg');
const LINES = ['Opening the coffin…', 'Reading the grimoire…', 'Dating the time of death…', 'Weighing the soul…', 'Writing the specs it never had…'];
const say = (text: string, error = false) => { msg.textContent = text; msg.classList.toggle('is-error', error); };

async function dig(raw: string): Promise<void> {
  const value = raw.trim().replace(/^(?!https?:\/\/)(github\.com\/)/, 'https://$1');
  const ref = parseGitHubUrl(value);
  if (!ref) {
    say('Nothing buried here. Paste a public github.com/owner/repo URL.', true);
    if (!REDUCED) { form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); }
    return;
  }
  input.value = ref.url.replace('https://', '');
  go.disabled = true;
  let i = 0;
  say(LINES[0]);
  const ticker = setInterval(() => say(LINES[++i % LINES.length]), 1300);
  try {
    const res = await fetch(`/api/autopsy?url=${encodeURIComponent(ref.url)}`);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
    history.replaceState(null, '', `?repo=${ref.owner}/${ref.repo}`);
    say(`${Object.keys(body.files).length} files exhumed. Scroll down.`);
    render(body as Result);
  } catch (err) {
    say(err instanceof Error ? err.message : 'The crypt is busy. Try again in a minute.', true);
  } finally {
    clearInterval(ticker);
    go.disabled = false;
  }
}

form.addEventListener('submit', (e) => { e.preventDefault(); void dig(input.value); });
$('#demo-corpse').addEventListener('click', () => { input.value = DEMO.replace('https://', ''); void dig(DEMO); });

const deep = new URLSearchParams(location.search).get('repo');
if (deep) { input.value = deep; void dig(deep); }
