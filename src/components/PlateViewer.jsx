import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { onPlateError } from "../data/plates";
import { specimenName } from "../data/specimenName";

// The plate, taken out of its case and laid on the table.
//
// On a specimen face the plate stands about 170 CSS px wide inside the glass,
// which is a third of a phone's width and a fraction of what was drawn: the
// plates are rendered at 1500px so that the veinlets and the stipple survive,
// and at case size none of that can be seen. Here the plate opens to fill the
// screen, and a second click (or tap) magnifies it to at least its full
// rendered size, centred on the point clicked, so the fine work can be read
// the way a visitor would bend over a real sheet.
//
// A native modal <dialog>, which traps focus without that being rebuilt by
// hand. Closing, though, always goes through onClose — the parent unmounts the
// viewer, and the unmount shuts the dialog. The dialog's own `close` event is
// not used for it: Chromium defers that event to its next rendering step, so in
// a page that is not being painted it never arrives, the parent never hears,
// and the case could not be opened a second time.
export default function PlateViewer({ src, preview, name, onClose }) {
  const dialog = useRef(null);
  const stage = useRef(null);
  const img = useRef(null);
  // the magnified width in CSS px, or null while the plate is fitted
  const [zoomWidth, setZoomWidth] = useState(null);
  // where to centre the magnified view: the clicked point, as fractions
  const focus = useRef({ fx: 0.5, fy: 0.5 });
  const drag = useRef(null);
  // Until the whole plate is here, the copy from the case stands in for it.
  const [arrived, setArrived] = useState(false);
  const standIn = preview && !arrived ? { backgroundImage: `url(${preview})`, backgroundSize: "100% 100%" } : undefined;

  useEffect(() => {
    const d = dialog.current;
    const opener = document.activeElement;
    if (!d.open) d.showModal();
    return () => {
      if (d.open) d.close();
      // back to the case that opened it, so a keyboard user is where they were
      opener?.focus?.();
    };
  }, []);

  useLayoutEffect(() => {
    if (!zoomWidth) return;
    const s = stage.current;
    const box = img.current;
    s.scrollLeft = box.offsetLeft + focus.current.fx * box.offsetWidth - s.clientWidth / 2;
    s.scrollTop = box.offsetTop + focus.current.fy * box.offsetHeight - s.clientHeight / 2;
  }, [zoomWidth]);

  // At least the plate's own 1500px, and never less than twice the fitted
  // size, so magnifying always shows something new: on a phone that is about
  // four times closer, on a large screen twice.
  function magnify(fx = 0.5, fy = 0.5) {
    const fitted = img.current.getBoundingClientRect().width;
    focus.current = { fx, fy };
    setZoomWidth(Math.round(Math.max(img.current.naturalWidth || 1500, fitted * 2)));
  }

  function onPlateClick(e) {
    if (drag.current?.moved) return;
    if (zoomWidth) return setZoomWidth(null);
    const r = e.currentTarget.getBoundingClientRect();
    magnify((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  }

  // A mouse drags the magnified plate about; a finger already scrolls it.
  function onPointerDown(e) {
    if (!zoomWidth || e.pointerType !== "mouse" || e.button !== 0) return;
    const s = stage.current;
    drag.current = { x: e.clientX, y: e.clientY, left: s.scrollLeft, top: s.scrollTop, moved: false };
  }
  function onPointerMove(e) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    stage.current.scrollLeft = d.left - dx;
    stage.current.scrollTop = d.top - dy;
  }
  function onPointerUp() {
    // cleared after the click that ends a drag has been seen and ignored
    setTimeout(() => (drag.current = null));
  }

  const label = specimenName(name);
  const press = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches ? "tap" : "click";

  return (
    <dialog
      ref={dialog}
      className="plate-viewer"
      aria-label={`Plate: ${label}`}
      // Escape asks the dialog to cancel; it is told no, and the parent closes it
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        onClose();
      }}
    >
      <div className="plate-viewer__bar">
        <p className="plate-viewer__name">{label}</p>
        <button
          type="button"
          className="plate-viewer__btn mono"
          aria-pressed={Boolean(zoomWidth)}
          onClick={() => (zoomWidth ? setZoomWidth(null) : magnify())}
        >
          {zoomWidth ? "Fit to screen" : "Magnify"}
        </button>
        <button type="button" className="plate-viewer__btn mono" onClick={onClose}>
          Close
        </button>
      </div>
      <div
        ref={stage}
        className={`plate-viewer__stage${zoomWidth ? " is-zoomed" : ""}`}
        // the empty table around the plate closes it, as a backdrop would
        onClick={(e) => e.target === e.currentTarget && onClose()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="plate-viewer__mat">
          <img
            ref={img}
            src={src}
            onLoad={() => setArrived(true)}
            alt={`Botanical plate of ${label}`}
            className={`plate-viewer__img${preview ? " is-plate" : ""}`}
            style={{ ...standIn, ...(zoomWidth && { width: `${zoomWidth}px` }) }}
            onClick={onPlateClick}
            onError={onPlateError}
            draggable={false}
          />
        </div>
      </div>
      <p className="plate-viewer__hint mono" aria-hidden="true">
        {zoomWidth ? `Drag to look around · ${press} to fit` : `${press[0].toUpperCase()}${press.slice(1)} the plate to magnify`}
      </p>
    </dialog>
  );
}
