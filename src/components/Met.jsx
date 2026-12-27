import { dayInWords } from "../data/notebook";
import Postmark from "./Postmark";

// The mark of a specimen the visitor has met before. `words` where there is room
// to say so; elsewhere the stamp alone, and the words for whoever cannot see it.
export default function Met({ habitat, day, words = false }) {
  const said = `stamped ${dayInWords(day, true)}`;
  return (
    <span className="met" title={words ? undefined : `In your notebook, ${said}`}>
      <Postmark habitat={habitat} small />
      <span className={words ? undefined : "sr-only"}>{said}</span>
    </span>
  );
}
