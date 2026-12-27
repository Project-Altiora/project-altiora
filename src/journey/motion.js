function createMover({ stiff, kick, most, near }, at = 0) {
  const m = {
    at, goal: at, speed: 0,
    get still() {
      return m.at === m.goal;
    },
    set(to) {
      m.at = m.goal = to;
      m.speed = 0;
    },
    send(to) {
      const away = to - m.at, way = Math.sign(away);
      m.goal = to;
      m.speed = way * Math.min(stiff * Math.abs(away), Math.max(kick, m.speed * way));
    },
    step(dt) {
      const away = m.at - m.goal, pull = m.speed + stiff * away, fade = Math.exp(-stiff * dt);
      const to = m.goal + (away + pull * dt) * fade, way = Math.sign(to - m.at);
      if (Math.abs(to - m.at) > most * dt) {
        m.speed = way * most;
        m.at += m.speed * dt;
      } else {
        m.speed = (m.speed - stiff * pull * dt) * fade;
        m.at = to;
      }
      if (Math.abs(m.goal - m.at) < near && Math.abs(m.speed) < 20 * near) m.set(m.goal);
      return !m.still;
    },
  };
  return m;
}
