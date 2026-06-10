const API = "http://localhost:4000";
const message = "厨房水龙头一直漏水，比较急，预算100-300";

const login = await fetch(`${API}/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ email: "demo@repairquote.app", password: "Demo1234!" }),
});
const { token } = (await login.json()) as { token: string };

const chat = await fetch(`${API}/chat`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({ message, repair_request_id: null }),
});
const data = await chat.json();
console.log("status", chat.status);
console.log("problem echoed:", message);
console.log("summary:", data.data?.structure?.issue_summary);
console.log("category:", data.data?.structure?.normalized_category);
