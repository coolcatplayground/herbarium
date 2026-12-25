const at = (file) => `${import.meta.env.BASE_URL}cases/${file}`;

// The petals of one bloom, as a shape for a colour to fill. The mask goes in
// inline because a relative url() in the stylesheet resolves against /assets/.
function Petals({ side, color }) {
  const mask = `url(${at(`rose-${side}.webp`)})`;
  return <span className="rose__petals" style={{ background: color, WebkitMaskImage: mask, maskImage: mask }} />;
}

// The colour the sliders arrive at, on the flower they are about. The spray is
// painted with petals in neutral grey, and the model's colour is laid over them,
// so every shade it can give is a rose somebody could hold up.
//
// Given one arm's colour it shows that bloom; given both, the whole spray.
export default function RoseSwatch({ left, right, label }) {
  const shown = left && right ? "spray" : left ? "left" : "right";
  return (
    <div role="img" aria-label={label} className={`rose rose--${shown}`}>
      <div className="rose__spray">
        <img src={at("rose.webp")} alt="" width="960" height="742" />
        {left && <Petals side="left" color={left} />}
        {right && <Petals side="right" color={right} />}
      </div>
    </div>
  );
}
