// The editable lines of the manual entry form: م · الحساب* · البيان · مدين · دائن · delete (NOT the product
// LinesTable: an entry line is an account + ONE amount).
// - الحساب = the leaf accounts ("1101 — الخزنة الرئيسية", the type under it). Under it (EntryLineParty): "العميل"* on
//   1103, "المورد"* on 2101, «الموظف»* on 1107 and an optional «العربية» on an EXPENSE account (Week 7). Another account
//   clears them.
// - مدين / دائن: typing a non-zero amount in one side clears the other (a line is a debit OR a credit).
// - "+ إضافة سطر" adds a row (its account search gets the focus); the delete button is hidden on the last row; a
//   filled row asks first.
// - errors[i] = { accountId, customerId, supplierId, employeeId, vehicleId, description, debit, credit, line (the
//   whole row: a server "lines.N") }; highlightIndex = the red row of a server error (scrolled into view).
import { useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import Button from "../../../components/ui/Button";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import DataTable from "../../../components/ui/DataTable";
import Input from "../../../components/ui/Input";
import SearchSelect from "../../../components/ui/SearchSelect";
import { accountOption } from "../../../utils/accounts";
import {
  CLEAR_LINE_ON_MISSING,
  LINE_DESCRIPTION_MAX,
  getLinePartyOptions,
  isEmptyEntryLine,
  newEntryLine,
} from "../entryForm";
import EntryLineParty from "./EntryLineParty";

const AMOUNT_INPUT = { inputMode: "decimal", dir: "ltr", autoComplete: "off" };

function requiredLabel(text) {
  return (
    <>
      {text}
      <span className="ms-0.5 text-red-600">*</span>
    </>
  );
}

// A typed amount that makes the line this side: not empty and not zero.
function isAmountTyped(text) {
  const value = text.trim();
  return value !== "" && Number(value) !== 0;
}

function EntryLinesEditor({ lines, onChange, lists, errors = [], highlightIndex = null, disabled = false }) {
  const containerRef = useRef(null);
  const [focusKey, setFocusKey] = useState(null);
  const [indexToDelete, setIndexToDelete] = useState(null);

  const accountOptions = lists.accounts.map(accountOption);
  const partyOptions = getLinePartyOptions(lists);

  // A server error on a line: bring that row into view.
  useEffect(() => {
    if (highlightIndex === null) return;
    const row = containerRef.current?.querySelectorAll("tbody tr")[highlightIndex];
    row?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [highlightIndex]);

  function updateLine(index, changes) {
    onChange(lines.map((line, lineIndex) => (lineIndex === index ? { ...line, ...changes } : line)));
  }

  // Another account: every party of the line (and the saved names) goes.
  function chooseAccount(index, accountId) {
    updateLine(index, { ...CLEAR_LINE_ON_MISSING.accountId, accountId });
  }

  // side = "debit" | "credit"; the other side is cleared when this one gets an amount.
  function changeAmount(index, side, text) {
    const other = side === "debit" ? "credit" : "debit";
    updateLine(index, isAmountTyped(text) ? { [side]: text, [other]: "" } : { [side]: text });
  }

  function addLine() {
    const line = newEntryLine();
    setFocusKey(line.key);
    onChange([...lines, line]);
  }

  function removeLine(index) {
    onChange(lines.filter((_, lineIndex) => lineIndex !== index));
  }

  function askRemove(index) {
    if (isEmptyEntryLine(lines[index])) removeLine(index);
    else setIndexToDelete(index);
  }

  function renderAmount(line, index, side, label) {
    return (
      <Input
        className="w-28"
        aria-label={`${label} — السطر ${index + 1}`}
        {...AMOUNT_INPUT}
        value={line[side]}
        onChange={(event) => changeAmount(index, side, event.target.value)}
        error={errors[index]?.[side]}
        disabled={disabled}
      />
    );
  }

  const columns = [
    {
      key: "number",
      label: "م",
      render: (_, index) => <span className="block w-5 pt-2 text-slate-500">{index + 1}</span>,
    },
    {
      key: "account",
      label: requiredLabel("الحساب"),
      render: (line, index) => (
        <div className="w-64">
          <SearchSelect
            aria-label={`الحساب — السطر ${index + 1}`}
            value={line.accountId}
            onChange={(accountId) => chooseAccount(index, accountId)}
            options={accountOptions}
            placeholder="ابحث بالكود أو الاسم"
            missingLabel={`${line.savedAccountName || "حساب"} (محذوف)`}
            error={errors[index]?.accountId}
            autoFocus={line.key === focusKey}
            disabled={disabled}
          />
          <EntryLineParty
            line={line}
            accounts={lists.accounts}
            options={partyOptions}
            errors={errors[index]}
            disabled={disabled}
            onChange={(changes) => updateLine(index, changes)}
          />
          {errors[index]?.line && <p className="mt-1 whitespace-normal text-xs text-red-600">{errors[index].line}</p>}
        </div>
      ),
    },
    {
      key: "description",
      label: "البيان",
      render: (line, index) => (
        <Input
          className="w-52"
          aria-label={`البيان — السطر ${index + 1}`}
          maxLength={LINE_DESCRIPTION_MAX}
          placeholder="اختياري"
          value={line.description}
          onChange={(event) => updateLine(index, { description: event.target.value })}
          error={errors[index]?.description}
          disabled={disabled}
        />
      ),
    },
    { key: "debit", label: "مدين", render: (line, index) => renderAmount(line, index, "debit", "مدين") },
    { key: "credit", label: "دائن", render: (line, index) => renderAmount(line, index, "credit", "دائن") },
  ];

  return (
    <div ref={containerRef}>
      <DataTable
        dense
        columns={columns}
        rows={lines}
        rowKey="key"
        rowClassName={(_, index) => `align-top ${index === highlightIndex ? "bg-red-50" : ""}`}
        actionsLabel={<span className="sr-only">حذف السطر</span>}
        renderActions={(_, index) =>
          lines.length > 1 && (
            <Button
              variant="danger-ghost"
              size="icon" className="mt-0.5"
              title="حذف السطر"
              aria-label="حذف السطر"
              onClick={() => askRemove(index)}
              disabled={disabled}
            >
              <Trash2 size={16} />
            </Button>
          )
        }
      />
      <div className="mt-3">
        <Button variant="secondary" onClick={addLine} disabled={disabled}>
          <Plus size={16} />
          إضافة سطر
        </Button>
      </div>

      <ConfirmDialog
        open={indexToDelete !== null}
        title="حذف السطر"
        message={`حذف السطر رقم ${(indexToDelete ?? 0) + 1}؟`}
        confirmLabel="حذف السطر"
        onConfirm={() => {
          removeLine(indexToDelete);
          setIndexToDelete(null);
        }}
        onCancel={() => setIndexToDelete(null)}
      />
    </div>
  );
}

export default EntryLinesEditor;
