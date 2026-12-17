import { apiRequest } from "./api";

export const dashboardService = {
  getDashboard() {
    return apiRequest("/admin/dashboard");
  },
};
