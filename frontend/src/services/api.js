import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:4000/api" : "/api");

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// An expired or revoked token makes every call fail with 401. Clear the session and
// send the user to login once, keeping where they were so they can come back.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const sentToken = Boolean(error.config?.headers?.Authorization);
    const isAuthRequest = error.config?.url?.startsWith("/auth/");
    if (error.response?.status === 401 && sentToken && !isAuthRequest) {
      localStorage.removeItem("token");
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

export async function getMe() {
  const response = await api.get("/users/me");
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
