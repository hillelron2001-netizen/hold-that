// Which soldiers get a place in the drawing when a battle has more than it can draw: the nearest. A soldier keeps his place for as long as he is among them, so nothing kept by place is somebody else's a frame later. In a battle that fits, a soldier's place is his number, and none of this runs
export function makeSlots(max) {
  const slots = [], of = new Map(), S = { of: id => S.all ? id : of.get(id) ?? -1, id: i => S.all ? i : slots[i] ? slots[i].id : -1, all: true,
    // the soldiers to draw, by place. eye: where it is seen from; keep: one who is drawn wherever he is
    pick(list, eye, keep = null) {
      S.all = list.length <= max; if (S.all) { if (slots.length) { slots.length = 0; of.clear(); } return list; }
      const far = s => s === keep ? -1 : s.gone || s.dormant ? 1e12 : (s.pos.x - eye.x) ** 2 + (s.pos.y - eye.y) ** 2 + (s.pos.z - eye.z) ** 2, near = list.map(s => [far(s), s]).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).slice(0, max).map(q => q[1]), want = new Set(near), empty = [];
      for (let i = 0; i < max; i++) if (!slots[i] || !want.has(slots[i])) { if (slots[i]) of.delete(slots[i].id); slots[i] = null; empty.push(i); }
      for (const s of near) if (!of.has(s.id)) { const i = empty.shift(); slots[i] = s; of.set(s.id, i); } return slots;
    } };
  return S;
}
