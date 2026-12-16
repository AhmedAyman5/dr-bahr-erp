import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// The Cairo font is bundled (the app runs offline): only the weights the app uses (Arabic + latin glyphs).
import "@fontsource/cairo/400.css";
import "@fontsource/cairo/500.css";
import "@fontsource/cairo/600.css";
import "@fontsource/cairo/700.css";
import "./index.css";
import App from "./App.jsx";
import { installBrandTitle } from "./services/brand";
import { applyFontSize, getFontSize } from "./utils/fontSize";
import { applyTheme, getTheme } from "./utils/theme";

// The saved font size (حجم الخط) and color theme (الألوان) are applied before the first render, so there is no flash.
applyFontSize(getFontSize());
applyTheme(getTheme());
// The tab title from the last brand this browser saw (AXON or the company), + the PDF file name while printing.
installBrandTitle();

// The router lives in routes/AppRoutes.jsx (a data router: RouterProvider), rendered by App.
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
