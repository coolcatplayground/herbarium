import CaseRoom from "./CaseRoom";
import poisonPages from "./PoisonPages";
import * as play from "../../data/poisonRoom";

// Case 03 to investigate. A file of its own, fetched when somebody opens the case.
const engine = () => import("../poison/stage");

export default function PoisonRoom({ file, ...room }) {
  return <CaseRoom play={play} engine={engine} pages={poisonPages(file)} {...room} />;
}
