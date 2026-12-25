import { Link } from "react-router-dom";
import RoomBackdrop from "./RoomBackdrop";

// What stands where an address leads nowhere: a mistyped link, or one that lost
// its end on the way. It used to be a header, a footer and nothing between.
export default function WrongTurn({ heading, children }) {
  return (
    <div className="container threshold" style={{ padding: "40px 24px 100px" }}>
      {/* Back in the entrance hall, just inside the front door. */}
      <RoomBackdrop image="rooms/key-hall.webp" focus="38%" />
      <section className="placard" style={{ maxWidth: "620px" }}>
        <p className="eyebrow">Wrong Turn</p>
        <h2 style={{ fontSize: "var(--step3)" }}>{heading}</h2>
        <p style={{ color: "var(--ink-soft)", marginBottom: "18px" }}>{children}</p>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link to="/" className="paper-button">To the gallery</Link>
          <Link to="/exhibition" className="paper-button">To the exhibition hall</Link>
        </div>
      </section>
    </div>
  );
}
