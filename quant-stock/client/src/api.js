const BASE = "http://127.0.0.1:5174";

export async function apiSearch(q){
  const r = await fetch(`${BASE}/api/search?q=${encodeURIComponent(q)}`);
  if(!r.ok) throw new Error("search failed");
  return (await r.json()).data;
}

export async function apiStock(symbol){
  const r = await fetch(`${BASE}/api/stock/${encodeURIComponent(symbol)}`);
  if(!r.ok) throw new Error("stock failed");
  return (await r.json()).data;
}
