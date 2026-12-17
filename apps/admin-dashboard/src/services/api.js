const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

export async function apiRequest(
  endpoint,
  {
    method = "GET",
    body,
    headers = {},
    auth = true,
  } = {}
) {
  const token = localStorage.getItem("rescue_admin_token");

  const requestHeaders = {
    Accept: "application/json",
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }

  if (auth && token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Unable to connect to the Rescue 1122 server. Check that the backend is running."
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    result = null;
  }

  if (!response.ok) {
    if (response.status === 401 && auth) {
      window.dispatchEvent(new Event("rescue:auth-expired"));
    }

    const message =
      result?.error?.message ||
      result?.message ||
      `Request failed with status ${response.status}`;

    throw new Error(message);
  }

  if (result?.success === false) {
    throw new Error(
      result?.error?.message || result?.message || "Request failed"
    );
  }

  return result?.data ?? result;
}

export { API_BASE_URL };
