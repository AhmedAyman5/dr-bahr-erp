// دليل الاستخدام (/help): every page's explanation in one place, for every logged-in user (the Sidebar's bottom link,
// "كل الشروحات" of a page's "?"). Only the entries of pages the user may open (help/registry.js, the first path);
// their text is downloaded once (one lazy file per Sidebar group, helpGuide.loadHelpTexts). The groups follow the
// Sidebar's order; each page is a card (HelpCard) that opens its full explanation inline.
// A search box filters the cards (title, one-line summary, summary, glossary words; Arabic letter forms ignored).
import { useState } from "react";
import PageHeader from "../../components/layout/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import SearchInput from "../../components/ui/SearchInput";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { entryMatches, helpGroupsFor, loadHelpTexts, pageLinkOf } from "./helpGuide";
import HelpCard from "./components/HelpCard";

const LOAD_ERROR = "تعذر تحميل الشرح، حاول تاني";

function Help() {
  const user = useSessionUser();
  const groups = helpGroupsFor(user);
  // A plain string as the dependency: the text loads again only when the allowed groups change.
  const groupKey = groups.map((group) => group.id).join(",");
  const { data, loading, error, reload } = useLoadData(
    async () => (groupKey ? loadHelpTexts(groupKey.split(",")) : null),
    [groupKey],
    { errorMessage: () => LOAD_ERROR },
  );
  const [search, setSearch] = useState("");

  function renderGroups() {
    const shown = groups
      .map((group) => ({
        ...group,
        pages: group.pages.filter((page) => {
          const entry = data.entries[page.id];
          return entry && entryMatches(entry, data.glossary, search);
        }),
      }))
      .filter((group) => group.pages.length > 0);
    if (shown.length === 0) return <EmptyState message="مفيش شرح بالكلمة دي" />;

    return shown.map((group) => (
      <section key={group.id} aria-labelledby={`help-group-${group.id}`} className="mb-6">
        <h2 id={`help-group-${group.id}`} className="mb-3 text-lg font-bold text-slate-900">
          {group.title}
        </h2>
        <div className="space-y-3">
          {group.pages.map((page) => (
            <HelpCard key={page.id} entry={data.entries[page.id]} glossary={data.glossary} pageLink={pageLinkOf(page)} />
          ))}
        </div>
      </section>
    ));
  }

  function renderContent() {
    if (groups.length === 0) return <EmptyState message="لسه مفيش شروحات للصفحات اللي تقدر تفتحها" />;
    if (loading) return <LoadingState message="جارٍ تحميل الشروحات..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    return (
      <>
        <div className="mb-6">
          <SearchInput value={search} onChange={setSearch} placeholder="ابحث في الشروحات" aria-label="ابحث في الشروحات" />
        </div>
        {renderGroups()}
      </>
    );
  }

  return (
    <div>
      <PageHeader title="دليل الاستخدام" subtitle="شرح كل صفحة في البرنامج ببساطة، مع أمثلة" />
      {renderContent()}
    </div>
  );
}

export default Help;
