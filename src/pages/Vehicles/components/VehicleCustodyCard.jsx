// «رصيد العهدة» of a vehicle's details: custodyBalance (the server's, from the journal: the money that should be in
// the driver's pocket) with its debit / credit badge (an ASSET account: + = مدين) + what it means in plain words,
// and «حركة العهدة» = the custody account's ledger (a PageLink: plain text without reports.accounts).
import SectionCard from "../../../components/documents/SectionCard";
import BalanceCell from "../../../components/ui/BalanceCell";
import PageLink from "../../../components/ui/PageLink";

function meaning(balance) {
  const value = Number(balance);
  if (value > 0) return "فلوس المفروض تكون مع السواق دلوقتي";
  if (value < 0) return "السواق دفع من جيبه: الشركة هترجعهاله";
  return "مفيش فلوس مع السواق";
}

function VehicleCustodyCard({ vehicle }) {
  return (
    <SectionCard title="رصيد العهدة">
      <BalanceCell value={vehicle.custodyBalance} party="account" accountType="ASSET" large />
      <p className="mt-1 text-sm text-slate-500">{meaning(vehicle.custodyBalance)}</p>
      <p className="mt-3 text-sm">
        <span className="text-slate-500">حساب العهدة: </span>
        <bdi>
          {vehicle.custodyAccount ? `${vehicle.custodyAccount.code} — ${vehicle.custodyAccount.name}` : "-"}
        </bdi>
      </p>
      <PageLink to={`/accounts/${vehicle.custodyAccountId}/ledger`} className="mt-2 inline-block text-sm font-medium text-primary hover:underline" fallback={null}>
        حركة العهدة
      </PageLink>
    </SectionCard>
  );
}

export default VehicleCustodyCard;
