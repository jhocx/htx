export type Skill = {id: number; name: string};
export type TaskDraft = { key: string; title: string; skills: string[]; subtasks: TaskDraft[] };

export async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load data.");
  return response.json();
}

export function emptyTask(): TaskDraft {
  return { key: crypto.randomUUID(), title: "", skills: [], subtasks: [] };
}