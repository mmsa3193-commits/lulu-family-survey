// واجهة الاتصال بالخادم. نسخة المعاينة تستبدلها بـ window.LULU_BACKEND.
async function call(method, path, data) {
  const r = await fetch("/api" + path, { method, headers: data ? { "content-type": "application/json" } : {}, body: data ? JSON.stringify(data) : undefined, credentials: "same-origin" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "http"), { code: j.error, status: r.status });
  return j;
}
const live = {
  config: () => call("GET", "/config"),
  submit: (d) => call("POST", "/responses", d),
  chat: (messages) => call("POST", "/chat", { messages }),
  login: (password) => call("POST", "/admin/login", { password }),
  logout: () => call("POST", "/admin/logout", {}),
  responses: () => call("GET", "/admin/responses"),
  settings: () => call("GET", "/admin/settings"),
  remove: (id) => call("DELETE", "/admin/responses/" + id),
  async save(filename, blob) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  },
};
export const backend = window.LULU_BACKEND || live;
