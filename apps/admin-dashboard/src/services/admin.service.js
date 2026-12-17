import { apiRequest } from "./api";

const query = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== "" && value !== undefined && value !== null) search.set(key, value);
  });
  const suffix = search.toString();
  return suffix ? `?${suffix}` : "";
};

export const adminService = {
  getEmergencies: (params) => apiRequest(`/admin/emergencies${query(params)}`),
  getEmergency: (id) => apiRequest(`/admin/emergencies/${id}`),
  updateEmergencyStatus: (id, status) =>
    apiRequest(`/admin/emergencies/${id}/status`, { method: "PATCH", body: { status } }),
  getCitizens: (params) => apiRequest(`/admin/citizens${query(params)}`),
  getCitizen: (id) => apiRequest(`/admin/citizens/${id}`),
  getArticles: (params) => apiRequest(`/admin/awareness${query(params)}`),
  createArticle: (body) => apiRequest("/admin/awareness", { method: "POST", body }),
  updateArticle: (id, body) => apiRequest(`/admin/awareness/${id}`, { method: "PUT", body }),
  approveArticle: (id) => apiRequest(`/admin/awareness/${id}/approve`, { method: "PATCH" }),
  publishArticle: (id) => apiRequest(`/admin/awareness/${id}/publish`, { method: "PATCH" }),
  unpublishArticle: (id) => apiRequest(`/admin/awareness/${id}/unpublish`, { method: "PATCH" }),
  deleteArticle: (id) => apiRequest(`/admin/awareness/${id}`, { method: "DELETE" }),
  getAnalytics: () => apiRequest("/admin/analytics/overview"),
  getHospitals: () => apiRequest("/admin/hospitals"),
  createHospital: (body) => apiRequest("/admin/hospitals", { method: "POST", body }),
  assignHospitalHandover: (emergencyId, hospitalId) => apiRequest(`/admin/hospitals/emergencies/${emergencyId}/handovers`, { method: "POST", body: { hospitalId } }),
};
