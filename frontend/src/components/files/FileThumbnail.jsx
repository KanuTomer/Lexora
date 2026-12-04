import { FileText } from "lucide-react";
import { useState } from "react";
import { getThumbnailUrl } from "./fileUtils.js";
import { cx } from "../ui/cx.js";

export default function FileThumbnail({ file, className }) {
  const [failed, setFailed] = useState(false);
  const src = failed ? null : getThumbnailUrl(file.fileUrl);

  return (
    <span className={cx("relative block overflow-hidden rounded-md bg-brand-50 ring-1 ring-inset ring-line", className)}>
      {src ? (
        <img className="h-full w-full object-cover" src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-brand-400">
          <FileText className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
    </span>
  );
}
