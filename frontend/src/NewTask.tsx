import {useEffect, useState} from "react";
import {useNavigate} from "react-router";
import {getJson, type Skill} from "./api";

export default function NewTask() {
  const navigate = useNavigate();
  // The title typed so far
  const [title, setTitle] = useState("");
  // The skills retrieved
  const [skills, setSkills] = useState<Skill[]>([]);
  // The selected skills
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  // True while request is being sent
  const [saving, setSaving] = useState(false);

  // Runs when the page opens and load everything once
  // Call the API to retrieve skills for the checkboxes
  useEffect(() => {
    getJson<Skill[]>("/api/skills")
      .then(setSkills)
      .catch(() => setError("Could not load skills. Check if the backend is running."));
  }, []);

  // Tick or untick a skill
  function toggleSkill(name: string) {
    setSelected((current) =>
      current.includes(name) ? current.filter((item) => item !== name) : [...current, name]
    );
  }

  // Calls the API to create task
  async function createTask() {
    setError("");
    setSaving(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, skills: selected }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Could not create the task. Check if the backend is running.");
      }
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the task.");
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        createTask();
      }}
    >
      {error && <p role="alert">{error}</p>}
  <label htmlFor="title">Title</label>
  <input id="title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} required />

  <fieldset>
    <legend>Skills required</legend>
    {skills.map((skill) => (
      <label key={skill.id}>
        <input
          type="checkbox"
          checked={selected.includes(skill.name)}
          onChange={() => toggleSkill(skill.name)}
        />
        {skill.name}
      </label>
    ))}
  </fieldset>

  <button type="submit" disabled={saving}>Save</button>
</form>
  );
}