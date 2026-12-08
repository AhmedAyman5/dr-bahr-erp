// The company settings row for printing (the logo / name / tax number of CompanyPrintBlock, the invoice footer of
// PrintDocument): GET /settings once per page load (services/companySettings, shared cache). Never fails: no
// settings (an error) → null, the print just has no company block / footer.
// Usage: const company = useCompanySettings();   // null until loaded (or on an error)
import useLoadData from "./useLoadData";
import { getCompanySettings } from "../services/companySettings";

async function loadCompany() {
  try {
    return await getCompanySettings();
  } catch {
    return null;
  }
}

function useCompanySettings() {
  return useLoadData(loadCompany, []).data;
}

export default useCompanySettings;
