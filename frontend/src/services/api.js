import axios from "axios";

// The API is always same-origin: Vercel rewrites /api/* to Render in production and
// Vite proxies it to the local backend in development. That keeps the httpOnly session
// cookie first-party.
const api = axios.create({
  baseURL: "/api",
});

// Set by AuthContext while someone is signed in, so a 401 can be told apart from an
// anonymous visitor's first /users/me check.
let hasSession = false;
export function setHasSession(value) {
  hasSession = value;
}

// An expired or revoked session makes every call fail with 401. Send the user to login
// once, keeping where they were so they can come back.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthRequest = error.config?.url?.startsWith("/auth/");
    if (error.response?.status === 401 && hasSession && !isAuthRequest) {
      hasSession = false;
      if (window.location.pathname !== "/login") {
        const from = `${window.location.pathname}${window.location.search}`;
        window.location.assign(`/login?expired=1&from=${encodeURIComponent(from)}`);
      }
    }

    return Promise.reject(error);
  },
);

export async function signup(payload) {
  const response = await api.post("/auth/signup", payload);
  return response.data.data;
}

export async function login(payload) {
  const response = await api.post("/auth/login", payload);
  return response.data.data;
}

export async function googleSignIn(credential) {
  const response = await api.post("/auth/google", { credential });
  return response.data.data;
}

export async function logout() {
  await api.post("/auth/logout");
}

// Ends every other session of this account; this browser gets a fresh session cookie.
export async function signOutOtherSessions() {
  await api.post("/auth/sessions/sign-out-others");
}

// legacyToken: a token stored by a build before 0.5.0. The server answers with the
// session cookie, after which the stored token can be deleted.
export async function getMe({ legacyToken } = {}) {
  const headers = legacyToken ? { Authorization: `Bearer ${legacyToken}`, "X-Session-Upgrade": "1" } : undefined;
  const response = await api.get("/users/me", { headers });
  return response.data.data;
}

export async function verifyEmail(token) {
  const response = await api.post("/auth/verify-email", { token });
  return response.data.data;
}

export async function resendVerificationEmail() {
  const response = await api.post("/auth/verify-email/resend");
  return response.data.data;
}

export async function requestPasswordReset(email) {
  const response = await api.post("/auth/forgot-password", { email });
  return response.data.data;
}

export async function resetPassword(token, password) {
  const response = await api.post("/auth/reset-password", { token, password });
  return response.data.data;
}

export async function getUserProfile(id) {
  const response = await api.get(`/users/${id}`);
  return response.data.data;
}

export async function updateMe(payload) {
  const response = await api.patch("/users/me", payload);
  return response.data.data;
}

export async function uploadAvatar(formData) {
  const response = await api.patch("/users/me/avatar", formData);
  return response.data.data;
}

export async function updateMyDetails(payload) {
  const response = await api.patch("/users/me/details", payload);
  return response.data.data;
}

export async function getColleges() {
  const response = await api.get("/colleges");
  return response.data.data;
}

export async function getPrograms(params = {}) {
  const response = await api.get("/programs", { params });
  return response.data.data;
}

export async function getSubjects() {
  const response = await api.get("/subjects");
  return response.data.data;
}

export async function getFiles(params = {}, { signal } = {}) {
  const response = await api.get("/files", { params, signal });
  return response.data;
}

export async function searchFiles(params = {}, { signal } = {}) {
  const response = await api.get("/search", { params, signal });
  return response.data;
}

export async function uploadFile(formData, { onProgress } = {}) {
  const response = await api.post("/files/upload", formData, {
    onUploadProgress: onProgress
      ? (event) => event.total && onProgress(Math.round((event.loaded / event.total) * 100))
      : undefined,
  });
  return response.data.data;
}

export async function getFileById(id) {
  const response = await api.get(`/files/${id}`);
  return response.data.data;
}

export async function incrementDownload(id) {
  const response = await api.post(`/files/${id}/download`);
  return response.data.data;
}

export async function updateFile(id, payload) {
  const response = await api.patch(`/files/${id}`, payload);
  return response.data.data;
}

export async function deleteFile(id) {
  await api.delete(`/files/${id}`);
}

export async function getBookmarkedFiles() {
  const response = await api.get("/bookmarks");
  return response.data.data;
}

export async function toggleBookmark(fileId) {
  const response = await api.post(`/bookmarks/${fileId}`);
  return response.data.data;
}

export async function getModerationFiles(params = {}, { signal } = {}) {
  const response = await api.get("/moderation", { params, signal });
  return response.data;
}

export async function getStaleModerationFiles(params = {}, { signal } = {}) {
  const response = await api.get("/moderation/stale", { params, signal });
  return response.data;
}

export async function getModerationUsers() {
  const response = await api.get("/moderation/users");
  return response.data.data;
}

export async function getCourseModerators() {
  const response = await api.get("/moderators");
  return response.data.data;
}

export async function updateModerationUserPrivilege(id, uploadPrivilege) {
  const response = await api.patch(`/moderation/users/${id}/privilege`, { uploadPrivilege });
  return response.data.data;
}

export async function approveModerationFile(id) {
  const response = await api.post(`/moderation/${id}/approve`);
  return response.data.data;
}

export async function deleteModerationFile(id) {
  await api.post(`/moderation/${id}/delete`);
}

export async function rejectModerationFile(id, reason) {
  const response = await api.post(`/moderation/${id}/reject`, { reason });
  return response.data.data;
}

export async function ignoreModerationFile(id) {
  const response = await api.post(`/moderation/${id}/ignore`);
  return response.data.data;
}

export async function keepModerationFile(id) {
  const response = await api.post(`/moderation/${id}/keep`);
  return response.data.data;
}

export async function getReportedModerationFiles(params = {}, { signal } = {}) {
  const response = await api.get("/moderation/reported", { params, signal });
  return response.data;
}

export async function reportFile(payload) {
  const response = await api.post("/reports", payload);
  return response.data.data;
}

export async function getAdminUsers(params = {}) {
  const response = await api.get("/admin/users", { params });
  return response.data.data;
}

export async function createAdminUser(payload) {
  const response = await api.post("/admin/users", payload);
  return response.data.data;
}

export async function updateAdminUser(id, payload) {
  const response = await api.patch(`/admin/users/${id}`, payload);
  return response.data.data;
}

export async function deleteAdminUser(id) {
  const response = await api.delete(`/admin/users/${id}`);
  return response.data.data;
}

export async function updateAdminUserRole(id, role) {
  const response = await api.patch(`/admin/users/${id}/role`, { role });
  return response.data.data;
}

export async function getAdminColleges() {
  const response = await api.get("/admin/colleges");
  return response.data.data;
}

export async function createAdminCollege(payload) {
  const response = await api.post("/admin/colleges", payload);
  return response.data.data;
}

export async function updateAdminCollege(id, payload) {
  const response = await api.patch(`/admin/colleges/${id}`, payload);
  return response.data.data;
}

export async function deleteAdminCollege(id) {
  const response = await api.delete(`/admin/colleges/${id}`);
  return response.data.data;
}

export async function getAdminPrograms(params = {}) {
  const response = await api.get("/admin/programs", { params });
  return response.data.data;
}

export async function getAdminCourses(params = {}) {
  const response = await api.get("/admin/courses", { params });
  return response.data.data;
}

export async function createAdminCourse(payload) {
  const response = await api.post("/admin/courses", payload);
  return response.data.data;
}

export async function getAdminSemesters(params = {}) {
  const response = await api.get("/admin/semesters", { params });
  return response.data.data;
}

export async function createAdminSemester(payload) {
  const response = await api.post("/admin/semesters", payload);
  return response.data.data;
}

export async function getAdminSubjects(params = {}) {
  const response = await api.get("/admin/subjects", { params });
  return response.data.data;
}

export async function createAdminSubject(payload) {
  const response = await api.post("/admin/subjects", payload);
  return response.data.data;
}

export async function updateAdminSubject(id, payload) {
  const response = await api.patch(`/admin/subjects/${id}`, payload);
  return response.data.data;
}

export async function deleteAdminSubject(id) {
  const response = await api.delete(`/admin/subjects/${id}`);
  return response.data.data;
}

export async function importAdminAcademicData(payload) {
  const response = await api.post("/admin/import", payload);
  return response.data.data;
}

export async function rateFile(fileId, value) {
  const response = await api.put(`/files/${fileId}/rating`, { value });
  return response.data.data;
}

export async function removeFileRating(fileId) {
  const response = await api.delete(`/files/${fileId}/rating`);
  return response.data.data;
}

export async function getFileComments(fileId, params = {}) {
  const response = await api.get(`/files/${fileId}/comments`, { params });
  return response.data;
}

export async function addFileComment(fileId, payload) {
  const response = await api.post(`/files/${fileId}/comments`, payload);
  return response.data.data;
}

export async function deleteComment(commentId) {
  await api.delete(`/comments/${commentId}`);
}

export async function getNotifications(params = {}, { signal } = {}) {
  const response = await api.get("/notifications", { params, signal });
  return response.data;
}

export async function markNotificationRead(id) {
  await api.post(`/notifications/${id}/read`);
}

export async function markAllNotificationsRead() {
  const response = await api.post("/notifications/read-all");
  return response.data.data;
}

export async function previewAcademicImport(payload) {
  const response = await api.post("/admin/import/preview", payload);
  return response.data.data;
}

export async function getAuditLogs(params = {}) {
  const response = await api.get("/admin/audit-logs", { params });
  return response.data;
}

export async function getAuditActions() {
  const response = await api.get("/admin/audit-logs/actions");
  return response.data.data;
}

export async function getAdminAnalytics() {
  const response = await api.get("/admin/analytics");
  return response.data.data;
}
