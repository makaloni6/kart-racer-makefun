// A stand-in for a person at the keyboard: looks ten times a second, reacts late, and can only press keys fully down.
// `skill` says what they know: 0 steers only, 1 drifts bends and uses items, 2 also knows Lagoon Leap.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createKeyDriver(skill, { every = 6, delay = 9 } = {}) {
  let frame = 0;
  const pending = [];
  let keys = { steer: 0, throttle: 1, brake: false, drift: false, useItem: false };

  function decide(race) {
    const { player: p, track } = race;
    const { path, line, lineBend, shortcuts } = track;
    const leap = shortcuts[0];
    const before = leap.entryS - p.s;
    const strong = p.item === 'gust' || p.item === 'storm';
    const leaping = p.onRoute === leap || (skill > 1 && strong && before > -14 && before < 6);
    let goal;
    if (leaping || p.onRoute) {
      const route = p.onRoute ?? leap;
      goal = route.path.at(route.path.project(p.x, p.z).s + 10);
    } else {
      const k = path.index(Math.round((p.s + 8 + p.speed * 0.42) / path.spacing));
      goal = path.at(k * path.spacing, line[k] * 0.8);
    }
    const error = wrap(Math.atan2(goal.z - p.z, goal.x - p.x) - p.heading);
    let bend = 0;
    let tight = 0;
    for (let i = 2; i < 20; i += 1) bend += lineBend[path.index(p.index + i)] * path.spacing;
    for (let i = 0; i < 14; i += 1) tight = Math.max(tight, Math.abs(lineBend[path.index(p.index + i)]));
    const drift = skill > 0 && !leaping && (p.drift === 0 ? Math.abs(bend) > 0.7 && error * Math.sign(bend) > 0.24 : error * p.drift > -0.08);
    const saving = skill > 1 && strong && before > 0 && before < 260;
    return {
      steer: error > 0.06 ? 1 : error < -0.06 ? -1 : 0,
      throttle: 1,
      brake: skill === 0 && p.speed * tight > 1.7,
      drift,
      useItem: p.item !== null && (leaping ? p.onRoute === leap : !saving && (!strong || Math.abs(bend) < 0.4)),
    };
  }

  return (race) => {
    if (frame % every === 0) pending.push({ at: frame + delay, keys: decide(race) });
    frame += 1;
    let useItem = false;
    while (pending.length && pending[0].at <= frame) {
      keys = pending.shift().keys;
      useItem = keys.useItem;
    }
    return { ...keys, useItem };
  };
}
