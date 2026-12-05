import { useMutation, useQuery } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatDate } from "./files/fileUtils.js";
import { cx } from "./ui/cx.js";
import { queryClient } from "../lib/queryClient.js";
import { getNotifications, markAllNotificationsRead, markNotificationRead } from "../services/api.js";

// Checked every minute while the tab is open; that is enough for moderation outcomes
// and comment replies, and avoids keeping a socket open on Render's free plan.
const POLL_MS = 60 * 1000;

export default function NotificationsMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();
  const notificationsQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: ({ signal }) => getNotifications({ limit: 15 }, { signal }),
    refetchInterval: POLL_MS,
  });
  const notifications = notificationsQuery.data?.data ?? [];
  const unreadCount = notificationsQuery.data?.meta?.unreadCount ?? 0;

  const markAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  useEffect(() => {
    if (!isOpen) return undefined;
    function handleOutsideClick(event) {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function openNotification(notification) {
    setIsOpen(false);
    if (!notification.readAt) {
      markNotificationRead(notification.id)
        .then(() => queryClient.invalidateQueries({ queryKey: ["notifications"] }))
        .catch((error) => console.error("Failed to mark notification read", error));
    }
    if (notification.link) navigate(notification.link);
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface hover:text-ink"
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount ? (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>
      {isOpen ? (
        <div
          className="absolute right-0 top-11 z-40 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-line bg-canvas text-sm shadow-pop"
          role="menu"
        >
          <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
            <p className="font-medium text-ink">Notifications</p>
            {unreadCount ? (
              <button
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800"
                type="button"
                onClick={() => markAll.mutate()}
                disabled={markAll.isPending}
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </button>
            ) : null}
          </div>
          {notifications.length === 0 ? (
            <p className="px-3 py-6 text-center text-muted">
              {notificationsQuery.isError ? "Could not load notifications." : "Nothing new. Moderation results and replies show up here."}
            </p>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <button
                    className={cx("flex w-full gap-2.5 px-3 py-2.5 text-left hover:bg-surface", !notification.readAt && "bg-brand-50/50")}
                    type="button"
                    role="menuitem"
                    onClick={() => openNotification(notification)}
                  >
                    <span
                      className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", notification.readAt ? "bg-transparent" : "bg-brand-600")}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-ink">{notification.title}</span>
                      {notification.body ? <span className="mt-0.5 line-clamp-2 block text-muted">{notification.body}</span> : null}
                      <span className="mt-0.5 block text-xs text-muted">{formatDate(notification.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
