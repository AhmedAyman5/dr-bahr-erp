// The Sidebar's open groups, saved per user on this device (localStorage, key "sidebar-open-groups:<userId>", a JSON
// array of group ids from components/layout/sidebarGroups.js). Not sent to the backend; kept on logout.
//
// Usage:
//   const ids = getOpenGroups(user.id); // [] or the saved ids; null = nothing (valid) saved → the Sidebar's default
//   saveOpenGroups(user.id, ["sales", "stock"]);
// Unknown ids are not checked here: the Sidebar ignores them (knownGroupIds).

function storageKey(userId) {
  return `sidebar-open-groups:${userId}`;
}

// The saved ids, or null when nothing is saved, the value is broken or the storage is blocked.
export function getOpenGroups(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(userId)));
    if (!Array.isArray(saved)) return null;
    return saved.filter((id) => typeof id === "string");
  } catch {
    return null;
  }
}

export function saveOpenGroups(userId, ids) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(ids));
  } catch {
    // Storage blocked or full: the groups stay as they are until the page is reloaded.
  }
}
