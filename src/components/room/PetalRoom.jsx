import CaseRoom from "./CaseRoom";
import petalPages from "./PetalPages";
import { Over, Paper } from "./PetalTrial";
import * as play from "../../data/petalRoom";

// Case 01 to investigate. A file of its own, fetched when somebody opens the case.
const engine = () => import("../petal/stage"), trial = { Over, Paper };

export default function PetalRoom({ file, ...room }) {
  return <CaseRoom play={play} engine={engine} trial={trial} pages={petalPages(file)} {...room} />;
}
