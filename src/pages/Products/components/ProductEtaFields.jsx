// The optional ETA fields of the product form (بيانات الفاتورة الإلكترونية, FRONTEND_WEEK5_READ_FIRST 0.14):
// نوع كود الصنف + كود الصنف عند المصلحة, in a CollapsibleSection that starts open when the saved product has one of
// them and opens by itself on a server error under one of them.
// Usage: <ProductEtaFields form={form} initialForm={initialForm} fieldErrors={fieldErrors} onChange={handleChange} />
import CollapsibleSection from "../../../components/ui/CollapsibleSection";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import { ETA_SECTION_NOTE, ETA_SECTION_TITLE, ETA_TEXT_MAX, hasAnyValue } from "../../../utils/eta";
import { ETA_CODE_TYPES } from "../../../utils/labels";
import { PRODUCT_ETA_KEYS } from "../productForm";

function ProductEtaFields({ form, initialForm, fieldErrors, onChange }) {
  return (
    <CollapsibleSection
      title={ETA_SECTION_TITLE}
      note={ETA_SECTION_NOTE}
      defaultOpen={hasAnyValue(initialForm, PRODUCT_ETA_KEYS)}
      forceOpen={PRODUCT_ETA_KEYS.some((key) => fieldErrors[key])}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label="نوع كود الصنف"
          name="etaCodeType"
          value={form.etaCodeType}
          onChange={onChange}
          options={ETA_CODE_TYPES}
          placeholder="-"
          error={fieldErrors.etaCodeType}
        />
        <Input
          label="كود الصنف عند المصلحة"
          name="etaItemCode"
          dir="ltr"
          maxLength={ETA_TEXT_MAX}
          value={form.etaItemCode}
          onChange={onChange}
          error={fieldErrors.etaItemCode}
        />
      </div>
    </CollapsibleSection>
  );
}

export default ProductEtaFields;
