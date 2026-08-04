const SUPABASE_URL = 'https://cnjzshxrosgkmcelknrd.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNuanpzaHhyb3Nna21jZWxrbnJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU4MDYyMzcsImV4cCI6MjEwMTM4MjIzN30.8jtGQT2Co0UXZrH4jLfC1MW-VsqgHxuGc9TKJDXMLO0';

export { SUPABASE_URL, SUPABASE_ANON_KEY };

export async function callEdgeFunction(
  name: string,
  options: {
    method?: string;
    body?: object;
    params?: Record<string, string>;
  }
) {
  const url = new URL(`${SUPABASE_URL}/functions/v1/${name}`);
  if (options.params) {
    Object.entries(options.params).forEach(([k, v]) =>
      url.searchParams.set(k, v)
    );
  }

  console.log(`[API] Calling edge function: ${name}`, {
    method: options.method || 'GET',
    params: options.params,
    body: options.body,
  });

  const res = await fetch(url.toString(), {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    const text = await res.text();
    console.error(`[API] Edge function ${name} failed: ${res.status}`, text);
    throw new Error(`Edge function ${name} failed: ${res.status} — ${text}`);
  }

  const data = await res.json();
  console.log(`[API] Edge function ${name} response:`, data);
  return data;
}
