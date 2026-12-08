// "تحميل القالب" of the import page: GET /import/templates/<type> as a Blob, saved as "<type>-template.xlsx".
// Usage: const template = useTemplateDownload(type); → template.download(), template.downloading, template.error
// (the error belongs to the type it was asked for: another type hides it).
import { useState } from "react";
import { getErrorMessage } from "../../utils/errors";
import { downloadTemplate } from "./importApi";
import { readBlobError } from "./importTexts";

// A temporary object URL + <a download>; the URL is freed right after the click.
function saveFile(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function useTemplateDownload(type) {
  const [downloading, setDownloading] = useState(false);
  const [failure, setFailure] = useState(null); // { type, text }

  async function download() {
    setDownloading(true);
    setFailure(null);
    try {
      const blob = await downloadTemplate(type);
      saveFile(blob, `${type}-template.xlsx`);
    } catch (err) {
      // A failed blob answer is JSON inside a Blob: read it first, so the Arabic text follows its code.
      setFailure({ type, text: getErrorMessage(await readBlobError(err)) });
    } finally {
      setDownloading(false);
    }
  }

  return { download, downloading, error: failure?.type === type ? failure.text : "" };
}

export default useTemplateDownload;
