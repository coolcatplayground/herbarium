import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { isReturning, lastPlace } from "../data/galleryPlace";

export default function ScrollToTop() {
  const location = useLocation();
  const how = useNavigationType();
  const { pathname } = location;
  useEffect(() => {
    // the Gallery finds its own place when somebody comes back to it
    if (isReturning(location, how) && lastPlace()) return;
    // and so does the notebook
    if (pathname === "/notebook" && how === "POP") return;
    window.scrollTo(0, 0);
    // Only a change of page counts: a search or an answer in the address is
    // still the same page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  return null;
}
