export function getProfileId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem("kuchi_id");
  if (!id || id.length < 12) {
    const rnd = () => Math.random().toString(36).slice(2, 10);
    id = (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : rnd() + rnd() + rnd()).slice(0, 48);
    localStorage.setItem("kuchi_id", id);
  }
  return id;
}

export function getName(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("kuchi_name") || "";
}

export function setName(n: string) {
  localStorage.setItem("kuchi_name", n.slice(0, 14));
}

export interface Sess { token: string; pid: string }

export function saveSession(code: string, s: Sess) {
  sessionStorage.setItem("kuchi_s_" + code.toUpperCase(), JSON.stringify(s));
}
export function loadSession(code: string): Sess | null {
  try {
    const r = sessionStorage.getItem("kuchi_s_" + code.toUpperCase());
    return r ? (JSON.parse(r) as Sess) : null;
  } catch {
    return null;
  }
}
export function clearSession(code: string) {
  sessionStorage.removeItem("kuchi_s_" + code.toUpperCase());
}
