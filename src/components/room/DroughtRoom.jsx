import CaseRoom from "./CaseRoom";
import droughtPages from "./DroughtPages";
import { Over, Paper } from "./DroughtTrial";
import * as play from "../../data/droughtRoom";

// Case 02 to investigate. A file of its own, fetched when somebody opens the case.
const engine = () => import("../drought/stage"), trial = { Over, Paper };

export default function DroughtRoom({ file, ...room }) {
  return <CaseRoom play={play} engine={engine} trial={trial} pages={droughtPages(file)} {...room} />;
}
