const BASE_URL = "http://127.0.0.1:8000/api";

export async function apiFetch(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const error = data?.error || "Something went wrong";
    const extra = data || null;
    throw { error, extra, status: res.status };
  }

  return data;
}
