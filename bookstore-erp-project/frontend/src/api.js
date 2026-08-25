const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

export function createApi(token, onUnauthorized) {
  return async function api(path, options = {}) {
    const res = await fetch(API_URL + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(options.headers || {}),
      },
    });
    if (res.status === 401) {
      onUnauthorized?.();
      throw new Error("انتهت الجلسة، سجّل الدخول مرة أخرى");
    }
    if (!res.ok) {
      let err = { error: "حدث خطأ" };
      try { err = await res.json(); } catch (e) {}
      throw new Error(err.error || "حدث خطأ غير معروف");
    }
    if (res.status === 204) return null;
    return res.json();
  };
}

export { API_URL };
