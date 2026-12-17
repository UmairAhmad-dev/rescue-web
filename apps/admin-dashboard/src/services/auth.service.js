import { apiRequest } from "./api";

export const authService = {
  async adminLogin(identifier, password) {
    return apiRequest("/auth/admin/login", {
      method: "POST",
      auth: false,
      body: {
        identifier: identifier.trim(),
        password,
      },
    });
  },
};
