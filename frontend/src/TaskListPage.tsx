import {useEffect, useState} from "react";
import {getJson, type Skill} from "./api";

type Developer = {id: number; name: string; skills: Skill[]};
type Task = {
  id: number;
  title: string;
  status: string;
  assignee_name: string | null;
  skills: Skill[];
  parent_task_id: number | null;
};

const STATUSES = ["To-do", "In Progress", "Done"];

// True if the developer has every skill the task needs
function canDo(developer: Developer, task: Task) {
  return task.skills.every((task_skill) =>
    developer.skills.some((developer_skill) => developer_skill.id === task_skill.id)
  );
}

// Task 4: Displays a task's subtask under it
function withSubtasks(
  tasks: Task[],
  parentId: number | null = null,
  depth = 0
): {task: Task; depth: number} [] {
  return tasks.filter((task) => task.parent_task_id === parentId)
  .flatMap((task) => [{task, depth}, ...withSubtasks(tasks, task.id, depth + 1)]);
}

export default function TaskListPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [error, setError] = useState("");

  // Runs when the page opens and load everything once
  useEffect(() => {
    // Fetches tasks and developers at the same time and store both
    Promise.all([getJson<Task[]>("/api/tasks"), getJson<Developer[]>("/api/developers")])
      .then(([loadedTasks, loadedDevelopers]) => {
        setTasks(loadedTasks);
        setDevelopers(loadedDevelopers);
      })
      .catch(() => setError("Could not load data. Check if the backend is running."));
  }, []);

  // Runs when a dropdown is changed
  async function updateTask(
    id: number,
    changes: { status?: string; assignee_name?: string | null }
  ) {
    setError("");
    try {
      const response = await fetch(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Update failed. Check if the backend is running.");
      }
      setTasks(await getJson<Task[]>("/api/tasks"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  }
  return (
    <main>
      <h1>Tasks</h1>
      {error && <p role="alert">{error}</p>}
      <table>
        <thead>
          <tr>
            <th>Title</th>
            <th>Skills</th>
            <th>Status</th>
            <th>Assignee</th>
          </tr>
        </thead>
        <tbody>
          {withSubtasks(tasks).map(({task, depth}) => (
            <tr key={task.id}>
              <td style={{paddingLeft: depth * 24}}>{task.title}</td>
              <td>{task.skills.map((skill) => skill.name).join(", ")}</td>
              <td>
                <select
                  aria-label={`Status of ${task.title}`}
                  value={task.status}
                  onChange={(e) => updateTask(task.id, { status: e.target.value })}
                >
                  {STATUSES.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </td>
              <td>
                <select
                  aria-label={`Assignee of ${task.title}`}
                  value={task.assignee_name ?? ""}
                  onChange={(e) =>
                    updateTask(task.id, {
                      assignee_name: e.target.value === "" ? null : e.target.value,
                    })
                  }
                >
                  <option value="">Unassigned</option>
                  {developers
                  .filter((developer) => canDo(developer, task))
                  .map((developer) => 
                    (<option key={developer.id}>{developer.name}</option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}