import {useEffect, useState} from "react";
import {useNavigate} from "react-router";
import {emptyTask, getJson, type Skill} from "./api";
import NewTask from "./NewTask";

export default function CreateTaskPage() {
  const navigate = useNavigate();
  // The task being created, including subtasks
  const [task, setTask] = useState(emptyTask);
  // The skills retrieved
  const [allSkills, setAllSkills] = useState<Skill[]>([]);
  // Error message to show
  const [error, setError] = useState("");
  // True while request is being sent
  const [saving, setSaving] = useState(false);

  // Runs when the page opens and load everything once
  // Call the API to retrieve skills for the checkboxes
  useEffect(() => {
    getJson<Skill[]>("/api/skills")
      .then(setAllSkills)
      .catch(() => setError("Could not load skills. Is the backend running?"));
  }, []);

  // Sends the whole task tree in one POST
  async function createTask() {
    setError("");
    setSaving(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(task),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Could not create the task. Is the backend running?");
      }
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the task.");
      setSaving(false);
    }
  }

  return (
    <main>
      <h1>Create task</h1>
      {error && <p role="alert">{error}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createTask();
        }}
      >
        <NewTask task={task} number="1" allSkills={allSkills} onChange={setTask} />
        <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
      </form>
    </main>
  );
}