// Turns any API error into an Arabic message for the user.
// Uses the stable backend "code" + "field" — never the English "message" (one exception, CLAUDE.md §3 rule 9:
// STABLE_MESSAGE_AR: the Week 8 damaged-goods warehouse refusals, the Week 10 purchase invoice cancel refusal).
// Sources: ../backend/doc/week1/00-overview.txt, ../backend/doc/week2/00-overview.txt and week2flow.txt.
//
// Usage:
//   setError(getErrorMessage(err));
//   setError(getErrorMessage(err, { context: "login" }));
//   setError(getErrorMessage(err, { lineLabel: "السطر" })); // a journal entry: "السطر رقم 2: ..." (default "البند")
//
// Week 2 document lines: the field is "lines.N.<field>" (N starts at 0), e.g. "lines.2.quantity"
// → "البند رقم 3: الكمية المتاحة في المخزن غير كافية". To highlight that row in a form:
//   const lineError = getLineError(err); // { lineIndex: 2, field: "quantity" } or null
// An error about a WHOLE line has the field "lines.N" (no sub-field) → { lineIndex: N, field: null }.
//
// A 404 (GET /:id of a deleted / unknown record) is usually not shown as an error: if (isNotFoundError(err)) ...

import {
  CODE_FIELD_AR,
  ERROR_AR,
  FIELD_AR,
  LINE_CODE_FIELD_AR,
  LOGIN_FAILED_AR,
  NETWORK_ERROR_AR,
  PAYLOAD_TOO_LARGE_AR,
  STABLE_MESSAGE_AR,
  UNKNOWN_FIELD_AR,
  WHOLE_LINE,
} from "./errorTexts";

// "lines.2.quantity" → { lineIndex: 2, field: "quantity" }
// "lines.2"          → { lineIndex: 2, field: null }   (the whole line)
// any other field    → null                           ("lines" = all the lines is NOT a line error)
function parseLineField(field) {
  const match = /^lines\.(\d+)(?:\.(\w+))?$/.exec(field || "");
  if (!match) return null;
  return { lineIndex: Number(match[1]), field: match[2] ?? null };
}

// The document line an error belongs to, so a form can highlight that row.
// getLineError(err) → { lineIndex: 2, field: "quantity" } (lineIndex starts at 0) or null.
export function getLineError(error) {
  return parseLineField(error?.response?.data?.field);
}

// A 404 answer: the record (GET /:id) was deleted or never existed. Pages show "غير موجود أو محذوف" (or treat it as
// "no data") instead of an error state. isNotFoundError(err) → true / false.
export function isNotFoundError(error) {
  return error?.response?.status === 404;
}

export function getErrorMessage(error, options = {}) {
  // No response at all → server is down or there is no network.
  if (!error?.response) {
    return NETWORK_ERROR_AR;
  }

  // 413: the body was too big (before the code: it comes as BAD_REQUEST with no field).
  if (error.response.status === 413) return PAYLOAD_TOO_LARGE_AR;

  const { code, field, message: serverMessage } = error.response.data || {};

  if (code === "UNAUTHORIZED" && options.context === "login") {
    return LOGIN_FAILED_AR;
  }

  // A document line: "البند رقم 3: ..." (the user counts lines from 1; a journal entry says "السطر").
  const line = parseLineField(field);
  const fieldName = line ? line.field : field;
  const lineLabel = options.lineLabel || "البند";
  const withLine = (text) => (line ? `${lineLabel} رقم ${line.lineIndex + 1}: ${text}` : text);

  // Week 8: a refusal told apart only by its stable English text (the damaged-goods warehouse).
  const serverText = String(serverMessage ?? "");
  const stable = STABLE_MESSAGE_AR.find(
    (item) =>
      item.code === code &&
      item.field === fieldName &&
      (item.starts ? serverText.startsWith(item.starts) : serverText.includes(item.includes)),
  );
  if (stable) return withLine(stable.text);

  const special = CODE_FIELD_AR[`${code}:${field}`];
  if (special) return special;

  const lineSpecial = line ? LINE_CODE_FIELD_AR[`${code}:${fieldName ?? WHOLE_LINE}`] : undefined;

  const template = ERROR_AR[code] || ERROR_AR.INTERNAL_ERROR;
  const fieldLabel = FIELD_AR[fieldName] || UNKNOWN_FIELD_AR;
  return withLine(lineSpecial || template.replace("{field}", fieldLabel));
}
