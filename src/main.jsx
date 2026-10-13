import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// The four families, served from this site rather than Google Fonts: the same
// files and weights the Google link asked for, bundled with hashed names so
// they cache for good, and each split by script so a visitor downloads only
// the Latin they need.
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource/caveat/600.css";
import "@fontsource/caveat/700.css";
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
