import Breadcrumb from "../components/Breadcrumb.jsx";
import FileList from "../components/files/FileList.jsx";
import { Alert } from "../components/ui/Field.jsx";
import { ListSkeleton, PageHeader } from "../components/ui/States.jsx";
import { useBookmarks } from "../hooks/useBookmarks.js";

export default function BookmarksPage() {
  const { bookmarkedFiles, bookmarkError, isLoadingBookmarks } = useBookmarks();

  return (
    <div>
      <Breadcrumb items={[{ label: "Bookmarks" }]} />
      <PageHeader title="Bookmarks" description="Files you have starred, in one place." />

      {bookmarkError ? <Alert className="mb-4">{bookmarkError}</Alert> : null}
      {isLoadingBookmarks ? (
        <ListSkeleton />
      ) : (
        <FileList files={bookmarkedFiles} emptyMessage="Star a file from any list to keep it here." />
      )}
    </div>
  );
}
