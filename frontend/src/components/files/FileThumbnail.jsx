import { FileArchive, FileText, Presentation } from "lucide-react";
import { useState } from "react";
import { getFileFormat, getThumbnailUrl } from "./fileUtils.js";
import { cx } from "../ui/cx.js";

const formatIcons = { zip: FileArchive, pptx: Presentation };

export default function FileThumbnail({ file, className }) {
  const [failed, setFailed] = useState(false);
  const src = failed ? null : getThumbnailUrl(file.fileUrl);
  const format = getFileFormat(file);
  const Icon = formatIcons[format] ?? FileText;

  return (
    <span className={cx("relative block overflow-hidden rounded-md bg-brand-50 ring-1 ring-inset ring-line", className)}>
      {src ? (
        <img className="h-full w-full object-cover" src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span className="flex h-full w-full flex-col items-center justify-center gap-1 text-brand-500">
          <Icon className="h-6 w-6" aria-hidden="true" />
          {format ? <span className="text-[10px] font-semibold uppercase tracking-wide text-brand-700">{format}</span> : null}
        </span>
      )}
    </span>
  );
}
