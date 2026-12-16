// Usage:
//   <SearchInput value={search} onChange={setSearch} placeholder="ابحث بالاسم أو الكود" />
// Note: onChange receives the text directly (not the event). Other props (aria-label, onKeyDown, ...) go to the <input>.
// tone="chrome" = on the dark Sidebar of the themes (its search box): a see-through box with light text.
import { Search } from "lucide-react";

const TONES = {
  light: {
    icon: "text-slate-400",
    input: "border-slate-300 bg-white focus:border-primary focus:ring-primary/20",
  },
  chrome: {
    icon: "text-chrome-muted",
    input:
      "border-chrome-border bg-chrome-input text-chrome-strong placeholder:text-chrome-muted focus:border-accent focus:ring-accent/30",
  },
};

function SearchInput({ value, onChange, placeholder = "بحث...", className = "", tone = "light", ...rest }) {
  const colors = TONES[tone] ?? TONES.light;
  return (
    <div className={`relative w-full max-w-sm ${className}`}>
      <Search size={18} className={`pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 ${colors.icon}`} />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-lg border py-2 ps-10 pe-3 text-sm outline-none transition-colors focus:ring-2 ${colors.input}`}
        {...rest}
      />
    </div>
  );
}

export default SearchInput;
