// The color theme on screen now (utils/theme.js), re-rendering when the user picks another one in «المظهر».
// Usage:
//   const theme = useTheme(); // { id, label, darkChrome, preview }
// Colors come from the CSS tokens (bg-surface, bg-chrome, …), never from this object: read it only for a choice
// CSS can't make (the Sidebar's icon shade, the menu's check).
import { useSyncExternalStore } from "react";
import { getAppliedTheme, subscribeTheme } from "../utils/theme";

function useTheme() {
  return useSyncExternalStore(subscribeTheme, getAppliedTheme);
}

export default useTheme;
