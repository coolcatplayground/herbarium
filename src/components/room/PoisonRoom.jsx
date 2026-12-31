import CaseRoom from "./CaseRoom";
import poisonPages from "./PoisonPages";
import { Over, Paper } from "./PoisonTrial";
import * as play from "../../data/poisonRoom";

// Case 03 to investigate. A file of its own, fetched when somebody opens the case.
const engine = () => import("../poison/stage"), trial = { Over, Paper };

export default function PoisonRoom({ file, ...room }) {
  return <CaseRoom play={play} engine={engine} trial={trial} pages={poisonPages(file)} {...room} />;
}
