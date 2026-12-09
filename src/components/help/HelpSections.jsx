// The 7 sections of one help entry (help/content/<group>.js), in this order:
//   الصفحة دي بتعمل إيه؟ · إمتى تستخدمها؟ · خطوة بخطوة · مثال من الواقع · كلمات هتقابلها · خد بالك · صفحات ليها علاقة
// Shared by HelpModal (the "?" of a page) and pages/Help (دليل الاستخدام, each card opened inline).
// Usage:
//   <HelpSections entry={entry} glossary={glossary} />                      // headings h3 (in a modal)
//   <HelpSections entry={entry} glossary={glossary} level={4} onLinkClick={close} />
// glossary = help/terms.js GLOSSARY (loaded with the content); onLinkClick = called when a related page link is
// clicked (the modal closes). A related page the user may not open is plain text (PageLink).
import Alert from "../ui/Alert";
import PageLink from "../ui/PageLink";

// The «…» parts (labels the user finds on the screen) in bold.
function HelpText({ text }) {
  const parts = text.split(/(«[^»]*»)/);
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith("«") ? (
          <strong key={index} className="font-semibold">
            {part}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

function Section({ title, level, children }) {
  const Heading = `h${level}`;
  return (
    <section className="mt-5 first:mt-0">
      <Heading className="mb-2 text-sm font-bold text-slate-900">{title}</Heading>
      {children}
    </section>
  );
}

function HelpSections({ entry, glossary, level = 3, onLinkClick }) {
  return (
    <div className="text-sm leading-7 text-slate-700">
      <Section title="الصفحة دي بتعمل إيه؟" level={level}>
        <p>
          <HelpText text={entry.summary} />
        </p>
      </Section>

      <Section title="إمتى تستخدمها؟" level={level}>
        <ul className="list-disc space-y-1 ps-5">
          {entry.whenToUse.map((item) => (
            <li key={item}>
              <HelpText text={item} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="خطوة بخطوة" level={level}>
        <ol className="list-decimal space-y-1 ps-5">
          {entry.steps.map((step) => (
            <li key={step}>
              <HelpText text={step} />
            </li>
          ))}
        </ol>
      </Section>

      <Section title="مثال من الواقع" level={level}>
        <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
          {entry.example.map((sentence) => (
            <p key={sentence}>
              <HelpText text={sentence} />
            </p>
          ))}
        </div>
      </Section>

      <Section title="كلمات هتقابلها" level={level}>
        <dl className="space-y-1">
          {entry.terms.map((key) => (
            <div key={key}>
              <dt className="inline font-semibold text-slate-900">{glossary[key]?.term ?? key}</dt>
              <dd className="inline"> — {glossary[key]?.meaning}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="خد بالك" level={level}>
        <Alert type="warning" role="note">
          <ul className="list-disc space-y-1 ps-4 leading-7">
            {entry.warnings.map((warning) => (
              <li key={warning}>
                <HelpText text={warning} />
              </li>
            ))}
          </ul>
        </Alert>
      </Section>

      <Section title="صفحات ليها علاقة" level={level}>
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          {entry.related.map((link) => (
            <li key={link.to}>
              <PageLink to={link.to} onClick={onLinkClick}>
                {link.label}
              </PageLink>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

export default HelpSections;
