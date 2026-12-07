// Opens the role form of pages/Roles: add at once, edit after GET /roles/:id (the role + its users).
//
// Usage:
//   const editor = useRoleEditor({ onNotFound: () => { ...show "الدور غير موجود أو محذوف"; refresh(); } });
//   editor.openAdd();  editor.openEdit(row);  editor.close();  editor.retry();
//   editor.state = null (closed) | { role: null } (add) | { row, role, loading, error } (edit)
//   → while loading / error: the modal shows LoadingState / ErrorState; then <RoleFormModal role={editor.state.role} />.
// A 404 (deleted meanwhile) closes the form and calls onNotFound. An answer that arrives after the form was closed
// or another role was opened is ignored.
import { useRef, useState } from "react";
import { getErrorMessage, isNotFoundError } from "../../utils/errors";
import { getRole } from "./rolesApi";

function useRoleEditor({ onNotFound }) {
  const [state, setState] = useState(null);
  // The number of the newest open: an older answer is ignored.
  const openCounter = useRef(0);

  function openAdd() {
    openCounter.current += 1;
    setState({ row: null, role: null, loading: false, error: "" });
  }

  async function openEdit(row) {
    openCounter.current += 1;
    const openNumber = openCounter.current;
    setState({ row, role: null, loading: true, error: "" });
    try {
      const role = await getRole(row.id);
      if (openNumber === openCounter.current) setState({ row, role, loading: false, error: "" });
    } catch (err) {
      if (openNumber !== openCounter.current) return;
      if (isNotFoundError(err)) {
        setState(null);
        onNotFound();
      } else {
        setState({ row, role: null, loading: false, error: getErrorMessage(err) });
      }
    }
  }

  function close() {
    openCounter.current += 1;
    setState(null);
  }

  function retry() {
    if (state?.row) openEdit(state.row);
  }

  return { state, openAdd, openEdit, close, retry };
}

export default useRoleEditor;
