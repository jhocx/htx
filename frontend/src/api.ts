export type Skill = {id: number; name: string};

export async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load data.");
  return response.json();
}