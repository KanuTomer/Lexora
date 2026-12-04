import Breadcrumb from "../components/Breadcrumb.jsx";
import FileList from "../components/files/FileList.jsx";
import { Alert } from "../components/ui/Field.jsx";
import { ListSkeleton, PageHeader } from "../components/ui/States.jsx";
import { useBookmarks } from "../hooks/useBookmarks.js";
import { deleteFile, updateFile } from "../services/api.js";

export default function BookmarksPage() {
  const {
    bookmarkedFiles,
    bookmarkedIds,
    bookmarkError,
    isLoadingBookmarks,
    removeBookmarkedFile,
    toggleBookmark,
    updateBookmarkedFile,
  } = useBookmarks();

  async function handleUpdateFile(fileId, payload) {
    const updatedFile = await updateFile(fileId, payload);
    updateBookmarkedFile(updatedFile);
  }

  async function handleDeleteFile(fileId) {
    await deleteFile(fileId);
    removeBookmarkedFile(fileId);
  }

  return (
    <div>
      <Breadcrumb items={[{ label: "Bookmarks" }]} />
      <PageHeader title="Bookmarks" description="Files you have starred, in one place." />

      {bookmarkError ? <Alert className="mb-4">{bookmarkError}</Alert> : null}
      {isLoadingBookmarks ? (
        <ListSkeleton />
      ) : (
        <FileList
          bookmarkedIds={bookmarkedIds}
          files={bookmarkedFiles}
          onUpdateFile={handleUpdateFile}
          onDeleteFile={handleDeleteFile}
          onToggleBookmark={toggleBookmark}
          emptyMessage="Star a file from any list to keep it here."
        />
      )}
    </div>
  );
}
