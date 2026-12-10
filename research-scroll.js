import { gsap, ScrollTrigger } from './vendor/gsap-scrolltrigger-3.15.1.js';

gsap.registerPlugin(ScrollTrigger);

const main = document.getElementById('main');
const research = document.getElementById('research');
const projects = document.getElementById('projects');
const stories = [...research.querySelectorAll('.publication')].map(article => ({
  figure: article.querySelector('.paper-media'),
  image: article.querySelector('.paper-figure'),
  labels: [...article.querySelectorAll('.paper-phases li')],
  svg: null,
  stage: -1,
  progress: -1,
}));
const projectPreviews = [...projects.querySelectorAll('.project-preview')];
const phaseNames = ['one', 'two', 'three'];

const clamp = gsap.utils.clamp(0, 1);
const round = gsap.utils.snap(0.0001);

function blendAt(progress, center) {
  const t = clamp((progress - (center - 0.065)) / 0.13);
  return t * t * (3 - 2 * t);
}

function paintStory(story, progress, imageLoaded = false) {
  if (story.progress === progress && !imageLoaded) return;

  story.progress = progress;
  const stage = Math.min(2, Math.floor(progress * 3));
  const stepChanged = story.stage !== stage;
  if (stepChanged) {
    story.labels[story.stage]?.removeAttribute('aria-current');
    story.labels[stage].setAttribute('aria-current', 'step');
    story.stage = stage;
    story.figure.dataset.step = String(stage + 1);
  }

  const revealMiddle = blendAt(progress, 1 / 3);
  const revealEnd = blendAt(progress, 2 / 3);
  const weights = [1 - revealMiddle, revealMiddle - revealEnd, revealEnd];
  story.figure.style.setProperty('--scroll-accent', round(progress));

  if (!story.svg) return;
  if (stepChanged || imageLoaded) {
    story.svg.setAttribute('data-scroll-driven', '');
    story.svg.setAttribute('data-active-step', String(stage + 1));
  }
  story.svg.style.setProperty('--scroll-accent', round(progress));
  phaseNames.forEach((name, index) => {
    story.svg.style.setProperty('--weight-' + name, round(weights[index]));
    story.svg.style.setProperty('--progress-' + name, round(clamp(progress * 3 - index)));
  });
}

function resetStory(story) {
  story.labels[story.stage]?.removeAttribute('aria-current');
  story.stage = -1;
  story.progress = -1;
  story.figure.removeAttribute('data-step');
  story.figure.style.removeProperty('--scroll-accent');

  if (!story.svg) return;
  story.svg.removeAttribute('data-scroll-driven');
  story.svg.setAttribute('data-active-step', '1');
  story.svg.style.removeProperty('--scroll-accent');
  for (const name of phaseNames) {
    story.svg.style.removeProperty('--weight-' + name);
    story.svg.style.removeProperty('--progress-' + name);
  }
}

function attachImage(story) {
  const svg = story.image.contentDocument?.documentElement;
  if (svg?.localName !== 'svg') return;

  story.svg = svg;
  if (story.progress >= 0) paintStory(story, story.progress, true);
}

for (const story of stories) {
  story.image.addEventListener('load', () => attachImage(story));
  attachImage(story);
}

gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  research.setAttribute('data-scroll-motion', '');

  function registerPreview(figure, paint, sectionStart) {
    const figureTop = () => window.scrollY + figure.getBoundingClientRect().top;
    const start = () => Math.max(figureTop() - innerHeight * .83, sectionStart?.() ?? -Infinity);
    const end = () => Math.max(start() + 1, Math.min(
      Math.max(figureTop() - innerHeight * .26, start() + innerHeight * .17),
      ScrollTrigger.maxScroll(window),
    ));
    ScrollTrigger.create({
      trigger: figure,
      start,
      end,
      onUpdate: paint,
      onRefresh: paint,
    });
  }

  const researchStart = () => window.scrollY + research.getBoundingClientRect().top
    - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
  for (const [index, story] of stories.entries()) {
    registerPreview(story.figure, ({ progress }) => paintStory(story, progress), index === 0 ? researchStart : undefined);
  }
  for (const figure of projectPreviews) {
    registerPreview(figure, ({ progress }) => figure.style.setProperty('--preview-progress', round(progress)));
  }

  let refreshFrame = 0;
  const resizeObserver = new ResizeObserver(() => {
    if (refreshFrame) return;
    refreshFrame = requestAnimationFrame(() => {
      refreshFrame = 0;
      ScrollTrigger.refresh();
    });
  });
  resizeObserver.observe(main);

  return () => {
    cancelAnimationFrame(refreshFrame);
    resizeObserver.disconnect();
    research.removeAttribute('data-scroll-motion');
    stories.forEach(resetStory);
    for (const figure of projectPreviews) figure.style.removeProperty('--preview-progress');
  };
});
