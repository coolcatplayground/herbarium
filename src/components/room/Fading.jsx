import { useLayoutEffect, useRef } from "react";

// What is taken off the table does not vanish in a blink: a copy of it stays where it lay and
// fades, while the next thing is already there. `leaves` says how it goes, in keyframes.
//
// The copy keeps the classes and attributes of the thing itself. So whatever its looks depend
// on has to be said on the thing, not on the room round it, which has changed by then.
const FADE = [{ opacity: 1 }, { opacity: 0 }];

export default function Fading({ as: Piece = "div", ref: outer, leaves = FADE, lasts = 280, ...rest }) {
  const own = useRef(null), how = useRef({ leaves, lasts });
  useLayoutEffect(() => {
    const it = own.current, home = it.parentNode;
    return () => {
      const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = it;
      if (!home?.isConnected || !width || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const copy = it.cloneNode(true);
      copy.inert = true;
      copy.setAttribute("aria-hidden", "true");
      copy.classList.add("fading");
      Object.assign(copy.style, { position: "absolute", left: `${left}px`, top: `${top}px`, right: "auto", bottom: "auto", width: `${width}px`, height: `${height}px`, margin: 0 });
      home.append(copy);
      queueMicrotask(() => it.isConnected && copy.remove()); // it did not leave after all (StrictMode tries every effect twice)
      const gone = () => copy.remove();
      copy.animate(how.current.leaves, { duration: how.current.lasts, easing: "ease-out", fill: "forwards" }).finished.then(gone, gone);
    };
  }, []);
  return (
    <Piece
      ref={(node) => {
        own.current = node;
        if (typeof outer === "function") outer(node);
        else if (outer) outer.current = node;
      }}
      {...rest}
    />
  );
}
