// The brand to show (services/brand.js): { name, logo, title } — the company's name / logo from the settings, else
// AXON. Re-renders when the settings load or are saved. Reading it never asks the server: the Sidebar loads the
// settings (useCompanySettings), the login page shows the last brand this browser saw.
//
// Usage: const brand = useBrand();   <img src={brand.logo} alt={brand.name} />
import { useSyncExternalStore } from "react";
import { getBrand, subscribeBrand } from "../services/brand";

function useBrand() {
  return useSyncExternalStore(subscribeBrand, getBrand);
}

export default useBrand;
