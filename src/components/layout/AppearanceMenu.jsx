// Header button «المظهر» (Palette): a small panel with two choices, both saved on THIS device only:
//   «حجم الخط» — صغير · متوسط · كبير side by side (utils/fontSize.js: the root font size on <html>)
//   «الألوان»  — 6 cards, each a mini preview of its theme + its name, a check on the current one (utils/theme.js)
// A click applies at once and saves; the panel stays open so another choice can be tried.
//
// Keyboard: Enter / Space on the button opens it with the focus on the current size; Tab moves between the two
// groups; inside a group ← → ↑ ↓ / Home / End move AND choose (a radio group); Escape closes (focus back to the
// button). A click outside, or the focus leaving the panel, closes it too.
//
// Usage (Header): <AppearanceMenu buttonClassName={ROUND_BUTTON} />
import { useEffect, useRef, useState } from "react";
import { Check, Palette } from "lucide-react";
import useTheme from "../../hooks/useTheme";
import { FONT_SIZES, getFontSize, setFontSize } from "../../utils/fontSize";
import { THEMES, setTheme } from "../../utils/theme";

// Arrow keys inside a radio group: move to the next / previous option and choose it (RTL: ← = next).
function handleRadioKeys(event, values, current, choose) {
  const index = values.indexOf(current);
  const last = values.length - 1;
  const nextIndex = {
    ArrowLeft: index === last ? 0 : index + 1,
    ArrowDown: index === last ? 0 : index + 1,
    ArrowRight: index <= 0 ? last : index - 1,
    ArrowUp: index <= 0 ? last : index - 1,
    Home: 0,
    End: last,
  }[event.key];
  if (nextIndex === undefined) return;

  event.preventDefault();
  choose(values[nextIndex]);
  // The chosen option takes the focus (roving tabindex: only the checked option is in the Tab order).
  const options = event.currentTarget.querySelectorAll('[role="radio"]');
  options[nextIndex].focus();
}

// The mini picture of a theme: its Sidebar strip with the active pill dot + its page gradient with a surface card.
function ThemePreview({ preview }) {
  return (
    <span aria-hidden="true" className="flex h-12 overflow-hidden rounded-lg border border-black/10">
      <span className="flex w-1/4 flex-col items-center gap-1 border-e border-black/5 pt-2" style={{ background: preview.chrome }}>
        <span className="h-1.5 w-3/5 rounded-full" style={{ background: preview.active }} />
        <span className="h-1 w-2/5 rounded-full bg-current opacity-25" style={{ color: preview.active }} />
      </span>
      <span
        className="flex-1 p-1.5"
        style={{ background: `linear-gradient(135deg, ${preview.page}, ${preview.pageEnd})` }}
      >
        <span className="block h-full rounded-md border border-black/5" style={{ background: preview.surface }} />
      </span>
    </span>
  );
}

function AppearanceMenu({ buttonClassName }) {
  const theme = useTheme();
  const [fontSize, setCurrentFontSize] = useState(getFontSize);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);

  // While open: a click outside or Escape closes the panel.
  useEffect(() => {
    if (!open) return;

    function handleMouseDown(event) {
      if (!wrapperRef.current.contains(event.target)) setOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current.focus();
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Tab out of the panel (the focus goes outside the button + panel): close it.
  function handleBlur(event) {
    if (open && event.relatedTarget && !wrapperRef.current.contains(event.relatedTarget)) setOpen(false);
  }

  function chooseFontSize(value) {
    setFontSize(value);
    setCurrentFontSize(value);
  }

  return (
    <div ref={wrapperRef} className="relative" onBlur={handleBlur}>
      <button
        ref={buttonRef}
        type="button"
        title="المظهر"
        aria-label="المظهر"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={buttonClassName}
      >
        <Palette size={20} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="المظهر"
          className="absolute start-0 top-full z-40 mt-2 w-80 rounded-card border border-surface-border bg-surface p-4 shadow-popover"
        >
          <p id="appearance-font-size" className="mb-2 text-sm font-semibold text-slate-700">
            حجم الخط
          </p>
          <div
            role="radiogroup"
            aria-labelledby="appearance-font-size"
            onKeyDown={(event) => handleRadioKeys(event, FONT_SIZES.map((size) => size.value), fontSize, chooseFontSize)}
            className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1"
          >
            {FONT_SIZES.map((size) => {
              const checked = size.value === fontSize;
              return (
                <button
                  key={size.value}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  // The current size gets the focus when the panel opens (keyboard users start there).
                  autoFocus={checked}
                  onClick={() => chooseFontSize(size.value)}
                  className={`rounded-lg py-1.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 ${
                    checked ? "bg-white font-semibold text-primary shadow-sm" : "text-slate-600 hover:bg-white/60"
                  }`}
                >
                  {size.label}
                </button>
              );
            })}
          </div>

          <p id="appearance-themes" className="mt-4 mb-2 text-sm font-semibold text-slate-700">
            الألوان
          </p>
          <div
            role="radiogroup"
            aria-labelledby="appearance-themes"
            onKeyDown={(event) => handleRadioKeys(event, THEMES.map((item) => item.id), theme.id, setTheme)}
            className="grid grid-cols-2 gap-2"
          >
            {THEMES.map((item) => {
              const checked = item.id === theme.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  onClick={() => setTheme(item.id)}
                  className={`rounded-xl border p-1.5 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 ${
                    checked ? "border-primary bg-primary-soft" : "border-surface-border hover:bg-slate-100"
                  }`}
                >
                  <ThemePreview preview={item.preview} />
                  <span
                    className={`mt-1.5 flex items-center gap-1 text-xs ${checked ? "font-semibold text-primary" : "text-slate-700"}`}
                  >
                    {/* The check keeps its place (invisible) on the other cards, so the names line up. */}
                    <Check size={14} className={`shrink-0 ${checked ? "" : "invisible"}`} />
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-slate-500">الاختيار بيتحفظ على الجهاز ده بس.</p>
        </div>
      )}
    </div>
  );
}

export default AppearanceMenu;
