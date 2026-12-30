import express from "express";
import {Pool, type PoolClient} from "pg";
import {identifySkills} from "./llm";

const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

app.use(express.json());

type NewTask = {title: string; skills?: string[]; subtasks?: NewTask[]};

class BadRequestError extends Error {}

// Returns an error message if the task or any of its subtasks is invalid
function validateTask(task: any): string | null {
    const {title, skills = [], subtasks = []} = task ?? {};

    // Validate title
    if (typeof title !== "string" || title.trim() === "") return "Title is required.";

    // Validate skills 
    if (!Array.isArray(skills) || !skills.every((name) => typeof name === "string")) return "Skills must be a list of skills.";

    // Validate subtasks
    if (!Array.isArray(subtasks)) return "Subtasks must be a list of tasks.";

    for (const subtask of subtasks) {
        const error = validateTask(subtask);
        if (error !== null) return error;
    }
    return null;
}

// Task 5: Calls LLM for any task without skills picked
async function askLLM(task: NewTask, allowed_skills: string[]): Promise<NewTask> {
    let skills = task.skills ?? [];
    if (skills.length === 0) {
        skills = await identifySkills(task.title.trim(), allowed_skills);
    }

    const subtasks: NewTask[] = [];
    for (const subtask of task.subtasks ?? []) {
        subtasks.push(await askLLM(subtask, allowed_skills));
    }

    return {title: task.title, skills, subtasks}
}

// Saves a task, then each of its subtasks with this task as the parent
async function insertTask(client: PoolClient, task: NewTask, parent_task_id: number | null): Promise<object> {
    // Obtain skill_names from request with duplicates removed
    const skill_names = [...new Set(task.skills ?? [])];

    // Match skill_names in request with what is in skill table
    const found = await client.query(
        "SELECT id, name FROM skills WHERE name = ANY($1::text[]) ORDER BY name",
        [skill_names]
    );

    
    const unknown = skill_names.filter((skill_name) => !found.rows.some((skill) => skill.name === skill_name));
    if (unknown.length > 0) {
        throw new BadRequestError("Unknown skills: " + unknown.join(", "));
    }

    // Save the task
    const result = await client.query(
        `INSERT INTO tasks (title, status, parent_task_id)
        VALUES ($1, 'To-do', $2)
        RETURNING id, title, status, assignee_id, parent_task_id`,
        [task.title.trim(), parent_task_id]
    );

    const saved = result.rows[0];

    // Insert into tasks_skills all the skills for each task
    // Map pulls out the skill ids and unnest turns the lists into rows.
    await client.query(
        `INSERT INTO tasks_skills (task_id, skill_id)
        SELECT $1::int, unnest($2::int[])`,
        [saved.id, found.rows.map((skill) => skill.id)]
    );

    // Save the subtasks in the same way
    const subtasks: object[] = [];
    for (const subtask of task.subtasks ?? []) {
        subtasks.push(await insertTask(client, subtask, saved.id));
    }
    return {...saved, skills: found.rows, subtasks};
}

app.get("/skills", async (_req, res) => {
    const result = await pool.query("SELECT id, name FROM skills ORDER BY name");
    res.json(result.rows);
});

app.get("/developers", async (_req, res) => {
    const result = await pool.query(`
        SELECT d.id, d.name, 
            COALESCE (
                json_agg(json_build_object('id', s.id, 'name', s.name) ORDER BY s.name)
                    FILTER (WHERE s.id IS NOT NULL),
                '[]'
            ) AS skills
        FROM developers d
        LEFT JOIN developers_skills ds ON d.id = ds.developer_id
        LEFT JOIN skills s ON s.id = ds.skill_id
        GROUP BY d.id
        ORDER BY d.name
        `);
    res.json(result.rows);
});

app.get("/tasks", async (_req, res) => {
    const result = await pool.query(`
        SELECT t.id, t.title, d.id AS assignee_id, d.name AS assignee_name, t.status, t.parent_task_id,
            COALESCE (
                json_agg(json_build_object('id', s.id, 'name', s.name) ORDER BY s.name)
                    FILTER (WHERE s.id IS NOT NULL),
                '[]'
            ) AS skills
        FROM tasks t
        LEFT JOIN developers d ON t.assignee_id = d.id 
        LEFT JOIN tasks_skills ts ON t.id = ts.task_id 
        LEFT JOIN skills s ON s.id = ts.skill_id
        GROUP BY t.id, d.id
        ORDER BY t.title, t.id
        `);
    res.json(result.rows);
});

app.post("/tasks", async (req, res) => {
    const task_error = validateTask(req.body);
    if (task_error !== null) {
        res.status(400).json({error: task_error});
        return;
    }
    // Task 5
    const skills = await pool.query("SELECT name FROM skills ORDER BY name");
    let task: NewTask;
    try {
        task = await askLLM(req.body, skills.rows.map((skill) => skill.name));
    } catch (error) {
        console.error(error);
        res.status(502).json({error: "Could not ask LLM. Choose skills manually or try again."})
        return;
    }
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const created = await insertTask(client, task, null);
        await client.query("COMMIT");
        res.status(201).json(created);
    } catch (error) {
        await client.query("ROLLBACK");
        if (error instanceof BadRequestError) {
            res.status(400).json({error: error.message});
            return;
        }
        throw error;
    } finally {
        client.release();
    }
});


app.patch("/tasks/:id", async (req, res) => {
    const taskId = Number(req.params.id);
    const {status, assignee_name} = req.body ?? {};

    // Validate taskId
    if (!Number.isInteger(taskId)) {
        res.status(400).json({error: "Task id must be a number."});
        return;
    }

    // Validate status or assignee is present
    if (status === undefined && assignee_name === undefined) {
        res.status(400).json({error: "Status or assignee or both is required."});
        return;        
    }

    // Validate status if present
    if (status !== undefined && !["To-do", "In Progress", "Done"].includes(status)) {
        res.status(400).json({error: "Status must be one of 'To-do', 'In Progress', 'Done'."});
        return;
    }

    // Task 4: A task can only be "Done" if all its subtasks are "Done"
    if (status === "Done") {
        const undone_tasks = await pool.query(
            "SELECT title FROM tasks WHERE parent_task_id = $1 AND status != 'Done' ORDER BY id", [taskId]
        );

        if (undone_tasks.rows.length > 0) {
            const undone_task_titles = undone_tasks.rows.map((undone_task) => undone_task.title).join(", ");
            res.status(400).json({error: "The task has unfinished subtasks: " + undone_task_titles});
            return;
        }
    }

    // Optional enhancement: A subtask cannot be reopened while its parent is "Done"
    if (status !== undefined && status !== "Done") {
        const parents_with_status_done = await pool.query(
            `SELECT parent.title FROM tasks child JOIN tasks parent ON child.parent_task_id = parent.id
            WHERE child.id = $1 AND parent.status = 'Done'`, [taskId]
        );

        if (parents_with_status_done.rows.length > 0) {
            res.status(400).json({error: "Reopen the parent task first: " + parents_with_status_done.rows[0].title});
            return;
        }
    }

    // Validate assignee_name if present
    if (assignee_name !== undefined && assignee_name !== null && typeof assignee_name !== "string") {
        res.status(400).json({error: "Assignee must be null or a name."});
        return;
    }

    // Check the task exists
    const task = await pool.query(
        "SELECT id FROM tasks WHERE id = $1", [taskId]
    );
    if (task.rows.length === 0) {
        res.status(404).json({error: "Task not found."});
        return;
    }

    let assignee_id: number | null = null; 

    if (typeof assignee_name === "string") {
        // Check the developer exists
        const developer = await pool.query(
            "SELECT id from developers WHERE name = $1", [assignee_name]
        );
        if (developer.rows.length === 0) {
            res.status(404).json({error: "Assignee not found."});
            return;
        }
        assignee_id = developer.rows[0].id;

        // Get developer skills
        const developer_skills = await pool.query(
            "SELECT skill_id FROM developers_skills WHERE developer_id = $1", [assignee_id]
        );

        const developer_skill_ids = developer_skills.rows.map((row) => row.skill_id);

        // Get task skills
        const task_skills = await pool.query(
            `SELECT s.id, s.name 
            FROM tasks_skills ts JOIN skills s on ts.skill_id = s.id 
            WHERE ts.task_id = $1`, [taskId]
        );

        // Get the list of skill_id from task_skills that are not found in developer_skill_ids
        const missing = task_skills.rows.filter((skill) => !developer_skill_ids.includes(skill.id));
        
        if (missing.length > 0) {
            const missing_names = missing.map((skill) => skill.name).join(", ");
            res.status(400).json({error: `Assignee is missing skills: ${missing_names}.`});
            return;
        }
    }

    if (assignee_name === undefined) {
        const result = await pool.query(
            `UPDATE tasks SET status = $1 
            WHERE id = $2
            RETURNING id, title, assignee_id, status`, 
            [status, taskId]
        );
        res.json(result.rows[0]);
    } else {
        const result = await pool.query(
            `UPDATE tasks SET status = COALESCE($1, status), assignee_id = $2
            WHERE id = $3
            RETURNING id, title, assignee_id, status`, 
            [status, assignee_id, taskId]
        );
        res.json(result.rows[0]);
    }
});

app.listen(3000, () => {
    console.log("API running ON http://localhost:3000");
});