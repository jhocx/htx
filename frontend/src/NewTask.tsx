import {emptyTask, type Skill, type TaskDraft} from "./api";

type Props = {
  task: TaskDraft;
  // Task number for display only
  number: string;
  allSkills: Skill[];
  onChange: (task: TaskDraft) => void;
  onRemove?: () => void;
};

export default function NewTask({task, number, allSkills, onChange, onRemove}: Props) {
  // Adds or remove a skill name
  function toggleSkill(name: string) {
    const skills = task.skills.includes(name)
      ? task.skills.filter((item) => item !== name)
      : [...task.skills, name];
    onChange({...task, skills});
  }

  // Swaps in the updated version of one subtask and keeps the rest
  function changeSubtask(changed: TaskDraft) {
    const subtasks = task.subtasks.map((item) => (item.key === changed.key ? changed : item));
    onChange({...task, subtasks});
  }

  // Keeps every subtask except the one with this key
  function removeSubtask(key: string) {
    onChange({...task, subtasks: task.subtasks.filter((item) => item.key !== key)});
  }

  return (
    <div className="new-task">
      <h2>New task {number}</h2>
      <label>
        Title
        <input
          type="text"
          value={task.title}
          onChange={(e) => onChange({ ...task, title: e.target.value })}
          required
        />
      </label>
  <fieldset>
    <legend>Skills required</legend>
    {allSkills.map((skill) => (
      <label key={skill.id}>
        <input
          type="checkbox"
          checked={task.skills.includes(skill.name)}
          onChange={() => toggleSkill(skill.name)}
        />
        {skill.name}
      </label>
    ))}
  </fieldset>

  <div>
    <button
      type="button"
      onClick={() => onChange({...task, subtasks: [...task.subtasks, emptyTask()]})}
    >
      Add subtask
    </button>
    {onRemove && (
      <button type="button" onClick={onRemove}>
        Remove subtask
      </button>
    )}
  </div>

  {/* Each subtask is another NewTask, indented */}
  <div className="subtasks">
    {task.subtasks.map((subtask, index) => (
      <NewTask
        key={subtask.key}
        task={subtask}
        number={number + "." + (index + 1)}
        allSkills={allSkills}
        onChange={changeSubtask}
        onRemove={() => removeSubtask(subtask.key)}
      />
    ))}
  </div>
</div>
  );
}