"use strict";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const SCROLL_STEP = HOUR / 2;

function smoothStep(start, end, value) {
  const x = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

function createClock() {
  let offset = 0;
  let targetOffset = 0;
  let wheelRemainder = 0;

  function scroll(event) {
    if (event.ctrlKey || !Number.isFinite(event.deltaY) || !event.deltaY) return;
    if (event.cancelable) event.preventDefault();

    // Normalize wheel notches and accumulate smaller trackpad movements.
    const units = event.deltaMode === 1 ? event.deltaY / 3
      : event.deltaMode === 2 ? Math.sign(event.deltaY) : event.deltaY / 100;
    wheelRemainder -= Math.max(-8, Math.min(8, units));
    const steps = Math.trunc(wheelRemainder + Math.sign(wheelRemainder) * 1e-8);
    wheelRemainder -= steps;
    targetOffset += steps * SCROLL_STEP;
  }

  function hour(deltaTime, now = new Date()) {
    offset += (targetOffset - offset) * (1 - Math.exp(-deltaTime * 8));
    if (Math.abs(targetOffset - offset) < 1000) offset = targetOffset;

    if (Math.abs(offset) > DAY * 2) {
      const wholeDays = Math.trunc(offset / DAY) * DAY;
      offset -= wholeDays;
      targetOffset -= wholeDays;
    }

    const localTime = now.getHours() * HOUR + now.getMinutes() * 60000
      + now.getSeconds() * 1000 + now.getMilliseconds();
    return ((localTime + offset) % DAY + DAY) % DAY / HOUR;
  }

  return { scroll, hour };
}

// Artistic schedule in local time, not an astronomical solar calculation.
function sunlightAt(hour) {
  const rise = smoothStep(5, 7, hour);
  const set = smoothStep(16.5, 18.5, hour);
  const morning = smoothStep(5, 5.85, hour) * (1 - smoothStep(6.15, 7, hour));
  const evening = smoothStep(16.5, 17.35, hour) * (1 - smoothStep(17.65, 18.5, hour));
  return {
    daylight: 0.06 + 0.94 * rise * (1 - set),
    twilight: Math.max(morning, evening),
    dawn: morning > 0 ? 1 : 0,
  };
}

function weatherAt(elapsed) {
  const phase = elapsed % 480;
  const storm = smoothStep(235, 270, phase) * (1 - smoothStep(310, 345, phase));
  const strike = time => Math.exp(-Math.pow((phase - time) / 0.10, 2));
  return {
    storm,
    flash: storm * Math.max(strike(284), strike(284.25) * 0.6, strike(304)),
    wind: 0.75 + 0.25 * Math.sin(elapsed * 0.19) + storm * 1.2,
  };
}
