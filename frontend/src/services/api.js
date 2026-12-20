import axios from "axios";
const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api",
  withCredentials: true,
  timeout: 30000,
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
  config = {},
) {
  try {
    return (
      await client.request({
        url: path.includes("?") ? path : path + "/",
        method,
        timeout: path.endsWith("/generate") ? 310000 : 30000,
        ...config,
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
    return api(path, data, method, false, config);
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

export async function streamReply(path, data, onText) {
  let offset = 0,
    answer = "",
    done = false,
    error = "";
  function consume(raw) {
    if (typeof raw !== "string") return;
    const end = raw.lastIndexOf("\n") + 1;
    if (end <= offset) return;
    for (const line of raw.slice(offset, end).split("\n")) {
      if (!line) continue;
      let item;
      try {
        item = JSON.parse(line);
      } catch {
        continue;
      }
      if (item.delta) answer += item.delta;
      if (item.error) error = item.error;
      if (item.done) done = true;
    }
    offset = end;
    if (answer) onText(answer);
  }
  const response = await api(path, { ...data, stream: true }, "post", true, {
    timeout: 310000,
    onDownloadProgress: ({ event }) => {
      if (event.target.status === 200) consume(event.target.responseText);
    },
  });
  if (response?.result) return response.result;
  consume(response);
  if (!done)
    throw Object.assign(new Error(), {
      response: {
        data: { detail: error || "AI stopped before finishing. Try again." },
      },
    });
  return answer.trim();
}
