// One of several texts, in the room that the longest of them needs: when it changes,
// nothing beside it and nothing below it moves.
export default function OneOf({ now, of: texts, as: Piece = "span" }) {
  return (
    <Piece className="oneof">
      {texts.map((text, i) => (
        <Piece key={i} aria-hidden={i !== now}>{text}</Piece>
      ))}
    </Piece>
  );
}
