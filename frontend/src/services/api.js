import axios from "axios";
const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api",
  withCredentials: true,
});
let access, csrf, renewing;
export async function auth(action, data = {}) {
  csrf ||= (await client.get("auth/csrf/")).data.csrf;
  access = (
    await client.post("auth/" + action + "/", data, {
      headers: { "X-CSRFToken": csrf },
    })
  ).data.access;
}
export async function api(
  path,
  data,
  method = data ? "post" : "get",
  retry = true,
) {
  try {
    return (
      await client.request({
        url: path.includes("?") ? path : path + "/",
        method,
        data,
        headers: { Authorization: "Bearer " + access },
      })
    ).data;
  } catch (e) {
    if (e.response?.status !== 401 || !retry) throw e;
    try {
      await (renewing ||= auth("refresh").finally(() => (renewing = null)));
    } catch {
      location.assign("/login");
      throw e;
    }
    return api(path, data, method, false);
  }
}
export async function list(key) {
  let page = 1,
    rows = [],
    result;
  do {
    result = await api(key + "/?page=" + page++);
    rows.push(...result.results);
  } while (result.next);
  return rows;
}
