// Переключение языка: ?lang=ru в адресе, затем прошлый выбор, иначе эстонский.
const titles = { et: 'Multiservis — autoremont Kohtla-Järvel', ru: 'Multiservis — автосервис в Кохтла-Ярве' };
function setLang(lang) {
  if (!titles[lang]) lang = 'et';
  document.documentElement.lang = lang;
  document.title = titles[lang];
  document.querySelectorAll('[data-et]').forEach(el => {
    const text = el.dataset[lang];
    if (el.tagName === 'OPTION') el.textContent = text;
    else if (el.tagName === 'IMG') el.alt = text;
    else if (el.tagName === 'BUTTON') el.setAttribute('aria-label', text);
    else el.placeholder = text;
  });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  try { localStorage.setItem('lang', lang); } catch (e) {}
}
let saved;
try { saved = localStorage.getItem('lang'); } catch (e) {}
setLang(new URLSearchParams(location.search).get('lang') || saved || 'et');
document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));

const nav = document.getElementById('nav'), burger = document.querySelector('.burger');
const top_ = document.querySelector('.top');
function menu(open) { nav.classList.toggle('open', open); top_.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); }
// Шапка прозрачная на первом экране и тёмная после прокрутки
const paintTop = () => top_.classList.toggle('solid', scrollY > 8);
addEventListener('scroll', paintTop, { passive: true });
paintTop();

// Слайды первого экрана: переключаются сами каждые 6 секунд и по клику на пункт
const slides = document.querySelectorAll('.slides img'), tabs = document.querySelectorAll('[data-slide]');
let slide = 0, timer;
function show(n) {
  slide = n;
  slides.forEach((img, i) => img.classList.toggle('on', i === n));
  tabs.forEach((b, i) => b.setAttribute('aria-pressed', i === n));
}
function stop() { clearInterval(timer); }
function play() {
  stop();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show((slide + 1) % slides.length), 6000);
}
tabs.forEach((b, i) => b.addEventListener('click', () => { show(i); play(); }));
const feats = document.querySelector('.feats');
feats.addEventListener('mouseenter', stop);
feats.addEventListener('mouseleave', play);
play();
burger.addEventListener('click', () => menu(!nav.classList.contains('open')));
nav.addEventListener('click', () => menu(false));

// Услуги: открыта только одна строка
const rows = [...document.querySelectorAll('.row')];
function openRow(row) {
  rows.forEach(r => {
    r.classList.toggle('open', r === row);
    r.querySelector('.row-head').setAttribute('aria-expanded', r === row);
  });
}
rows.forEach(row => {
  row.querySelector('.row-head').addEventListener('click', () => openRow(row.classList.contains('open') ? null : row));
  // кнопка «Записаться» сразу выбирает услугу в форме
  row.querySelector('.btn').addEventListener('click', () => { document.querySelector('select[name=service]').value = row.dataset.id; });
});
// строки проявляются, когда до них доходит прокрутка
const seen = new IntersectionObserver(list => list.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); }
}), { rootMargin: '0px 0px -5% 0px' });
rows.forEach(r => seen.observe(r));
document.documentElement.classList.add('js');

const files = document.getElementById('files'), fileName = document.getElementById('fileName');
const fileDefault = fileName.innerHTML;
files.addEventListener('change', () => {
  if (!files.files.length) { fileName.innerHTML = fileDefault; return; }
  fileName.textContent = [...files.files].slice(0, 5).map(f => f.name).join(', ');
});

// Форма пока не подключена к почте: только показываем предупреждение
document.getElementById('form').addEventListener('submit', e => {
  e.preventDefault();
  document.getElementById('note').hidden = false;
});

// «С чем работаем»: та же механика, что в блоке характеристик на snapa
(function () {
  const section = document.querySelector('.show'), pin = section.querySelector('.show-pin');
  const figures = [...section.querySelectorAll('.show-media figure')], videos = figures.map(f => f.firstElementChild);
  const items = [...section.querySelectorAll('.show-list li')], toggle = section.querySelector('.show-toggle');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const last = figures.length - 1, all = figures.map((f, i) => i);
  const expoInOut = t => t === 0 || t === 1 ? t : t < .5 ? 2 ** (20 * t - 10) / 2 : (2 - 2 ** (10 - 20 * t)) / 2;
  const expoOut = t => t === 1 ? 1 : 1 - 2 ** (-10 * t);
  let active = 0, stack = all, pos = 0, frame = 0, visible = false, paused = still, jump = false;
  document.documentElement.classList.add('js');

  // какие два кадра сейчас участвуют в переходе и где они стоят
  function draw() {
    figures.forEach((f, n) => {
      const rank = stack.indexOf(n);
      const shift = rank === -1 ? (n < active ? -1 : 1) : rank - pos;
      f.style.transform = 'translateY(' + Math.max(-1, Math.min(1, shift)) * 100 + '%)';
    });
  }
  function move(to, ease, done) {
    const from = pos, start = performance.now();
    cancelAnimationFrame(frame);
    const step = now => {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - start) / 1000));
      pos = from + (to - from) * ease(t);
      draw();
      if (t < 1) frame = requestAnimationFrame(step);
      else { frame = 0; if (done) done(); }
    };
    frame = requestAnimationFrame(step);
  }
  function sync() {
    videos.forEach((v, i) => {
      if (i === active && visible && !paused) v.play().catch(() => {});
      else if (i === active || !frame) v.pause();
    });
  }
  function go(n) {
    const busy = !!frame, shown = stack[Math.round(pos)], direct = jump && shown !== n;
    jump = false;
    active = n;
    items.forEach((li, i) => li.toggleAttribute('aria-current', i === n));
    const v = videos[n];
    if (v.readyState) v.currentTime = +v.dataset.from;
    const done = () => { stack = all; pos = n; draw(); sync(); };
    if (direct) {
      // клик через несколько пунктов: переход сразу к нужному, без промежуточных
      stack = shown < n ? [shown, n] : [n, shown];
      pos = stack.indexOf(shown);
      move(stack.indexOf(n), expoInOut, done);
    } else {
      if (stack !== all) { stack = all; pos = shown; }
      move(n, busy ? expoOut : expoInOut, done);
    }
    sync();
  }

  videos.forEach(v => {
    const restart = () => { v.currentTime = +v.dataset.from; };
    v.addEventListener('loadedmetadata', restart);
    v.addEventListener('timeupdate', () => { if (v.currentTime >= +v.dataset.to) restart(); });
    v.addEventListener('ended', () => { restart(); sync(); });
  });
  // видео тяжёлые: грузим, только когда до блока остаётся два экрана
  new IntersectionObserver((e, o) => {
    if (!e[0].isIntersecting) return;
    videos.forEach(v => { v.muted = true; v.src = v.dataset.src; });
    videos[active].preload = 'auto';
    sync();
    o.disconnect();
  }, { rootMargin: '200% 0px' }).observe(section);
  new IntersectionObserver(e => { visible = e[0].isIntersecting; sync(); }).observe(section);

  function range() {
    const start = section.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(pin).top);
    return { start, length: last * pin.offsetHeight };
  }
  function onScroll() {
    const { start, length } = range();
    const n = Math.round(Math.max(0, Math.min(1, (scrollY - start) / length)) * last);
    if (n !== active) go(n);
    section.classList.toggle('in', section.getBoundingClientRect().top <= innerHeight * .3);
  }
  items.forEach((li, i) => li.firstElementChild.addEventListener('click', () => {
    if (i === active) return;
    jump = true;
    go(i);
    const { start, length } = range();
    scrollTo({ top: start + length * i / last, behavior: 'instant' });
  }));
  toggle.classList.toggle('paused', paused);
  toggle.addEventListener('click', () => { paused = !paused; toggle.classList.toggle('paused', paused); sync(); });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
})();

// «Как мы работаем»: колонка проявляется по мере прокрутки, плашка растягивается на всю ширину
(function () {
  const steps = [...document.querySelectorAll('.steps li')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function measure() {
    steps.forEach(li => {
      const badge = li.querySelector('.step-badge');
      badge.style.setProperty('--badge-start', Math.ceil(badge.firstElementChild.getBoundingClientRect().width) + 32 + 'px');
    });
  }
  function paint() {
    steps.forEach(li => {
      const badge = li.querySelector('.step-badge');
      const top = badge.getBoundingClientRect().top;
      const k = still ? 1 : Math.max(0, Math.min(1, (innerHeight * .94 - li.getBoundingClientRect().top) / Math.max(80, innerHeight * .24)));
      li.style.opacity = k * k * (3 - 2 * k);
      badge.toggleAttribute('data-open', still || top < innerHeight * .94);
    });
  }
  const redo = () => { measure(); paint(); };
  addEventListener('scroll', paint, { passive: true });
  addEventListener('resize', redo);
  document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', redo));
  document.fonts.ready.then(redo);
  redo();
})();
