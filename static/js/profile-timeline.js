const timelines = document.querySelectorAll('[data-resume-timeline]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;

function updateTimelines() {
  frame = 0;
  if (reducedMotion.matches) return;

  const readingLine = window.innerHeight * 0.72;
  for (const timeline of timelines) {
    const bounds = timeline.getBoundingClientRect();
    const nodeTop = parseFloat(getComputedStyle(timeline).getPropertyValue('--timeline-node-top'));
    const railStart = bounds.top + nodeTop;
    const railHeight = Math.max(bounds.bottom - railStart, 1);
    const progress = Math.max(0, Math.min((readingLine - railStart) / railHeight, 1));
    timeline.style.setProperty('--timeline-progress', progress);

    for (const row of timeline.children) {
      const rowStart = row.getBoundingClientRect().top;
      const padding = parseFloat(getComputedStyle(row).paddingTop);
      row.classList.toggle('is-reached', readingLine >= rowStart + row.clientTop + padding + nodeTop);
    }
  }
}

function scheduleUpdate() {
  if (!frame) frame = requestAnimationFrame(updateTimelines);
}

if (timelines.length) {
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('pageshow', scheduleUpdate);
  reducedMotion.addEventListener('change', scheduleUpdate);
  scheduleUpdate();
}
