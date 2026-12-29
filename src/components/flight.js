// How a file or a book comes from its place on the shelf to the middle of the room,
// and goes back there. It lies on a table (the element that is moved); `shut` is how
// much of it can be seen while it is closed.
export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The table's transform for which the closed thing covers its place exactly.
// `lean` turns it by so many degrees on the way, as a book is seen from its spine.
function away(place, table, shut, lean = 0) {
  const at = place?.getBoundingClientRect();
  if (!at?.width) return { transform: "translateY(60px) scale(0.86)", opacity: 0 };
  const c = table.getBoundingClientRect(), k = lean ? at.height / shut.height : at.width / shut.width;
  const mid = (r) => [r.left + r.width / 2, r.top + r.height / 2], [ax, ay] = mid(at), [cx, cy] = mid(c), [sx, sy] = mid(shut);
  return { transform: `translate(${ax - cx - k * (sx - cx)}px, ${ay - cy - k * (sy - cy)}px) scale(${k})${lean ? ` rotateY(${lean}deg)` : ""}`, opacity: 1 };
}
const HERE = { transform: "none", opacity: 1 };

// Where the closed thing is: two halves, and it is the right one that is seen, moved
// to the middle; or, where there is room for one page only, all of it.
export function closed(thing, half) {
  const r = thing.getBoundingClientRect();
  return half ? { left: r.left + r.width / 2, top: r.top, width: r.width / 2, height: r.height } : r;
}

export function comeOut(place, table, shut, lean) {
  return table.animate([away(place, table, shut, lean), HERE], { duration: 480, easing: "cubic-bezier(.25, .8, .3, 1)" });
}
export function goBack(place, table, shut, lean) {
  return table.animate([HERE, away(place, table, shut, lean)], { duration: 340, easing: "cubic-bezier(.45, 0, .3, 1)", fill: "forwards" });
}
