// The save bar of a full-page document form: حفظ (submits the form) + إلغاء. It stays at the bottom of the screen
// while the page scrolls: the negative bottom / margins cancel <main>'s padding, so the bar touches the screen's
// bottom edge and spans the whole content width. Render it as the last child of the <form>.
// Usage:
//   <FormSaveBar saving={saving} onCancel={() => navigate(cancelTo)} />
//   saveDisabled                → حفظ disabled (e.g. while the linked invoice loads)
//   blockedTitle="الفاتورة ..." → حفظ disabled with the reason as a tooltip (the form can't be saved at all)
import { Save } from "lucide-react";
import Button from "../ui/Button";

function FormSaveBar({ saving, onCancel, saveDisabled, blockedTitle }) {
  return (
    <div className="sticky -bottom-4 z-10 -mx-4 -mb-4 mt-6 flex items-center gap-2 border-t border-slate-200 bg-white px-4 py-3 lg:-bottom-6 lg:-mx-6 lg:-mb-6 lg:px-6">
      {blockedTitle ? (
        // A disabled button shows no tooltip in every browser: the title sits on a wrapper.
        <span title={blockedTitle}>
          <Button type="submit" disabled>
            <Save size={16} />
            حفظ
          </Button>
        </span>
      ) : (
        <Button type="submit" loading={saving} disabled={saveDisabled}>
          <Save size={16} />
          حفظ
        </Button>
      )}
      <Button variant="secondary" disabled={saving} onClick={onCancel}>
        إلغاء
      </Button>
    </div>
  );
}

export default FormSaveBar;
