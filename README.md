# Task Assignment App

A single page application (SPA) for creating tasks and subtasks, tracking their statuses and assigning them to developers with required skills.
Built with PostgreSQL, Express, React and TypeScript.

## Set Up

Ports 3000 and 8080 must be free.

Requires Docker Desktop, run it.

Run these commands from the project's top folder.

1. Create the settings file:
    ```bash
    cp .env.example .env
    ```

2. Get a free Gemini API key from https://aistudio.google.com/apikey and add it to `.env`:
    ```
    GEMINI_API_KEY=your-key-here
    ```

3. Start the app:
    ```bash
    docker compose up --build
    ```

    The first run might take a few minutes to download and build. The tables and seed data are created automatically. 

4. Open http://localhost:8080.
    
    Press Ctrl+C to stop the app. To also delete its data and start fresh: 
    ```bash
    docker compose down -v
    ```

## API

The backend APIs run on http://localhost:3000.

| Endpoint | Description | Body | 
| --- | --- | --- |
| GET /skills | List skills and all their relevant properties | |
| GET /developers | List developers and all their relevant properties | |
| GET /tasks | List tasks with skills, status, assignee and parent task | |
| POST /tasks | Create a task with optional nested subtasks. Skills are identified by LLM if left empty. | `{ "title": "Build login page", "skills": ["Frontend"], "subtasks": [{ "title": "Add username box" }] }` |
| PATCH /tasks/:id | Change a task's status, assignee or both. A null assignee unassigns the task. | { "status": "Done", "assignee_name": "Alice" } |

## Dependencies

### Backend

| Library | Justification |
| --- | --- |
| `express` | Handles routing and JSON requests. It is small which suits our API with 5 endpoints |
| `pg` | Connect to PostgreSQL. I wrote plain SQL instead of using an ORM as there are only a few queries. Queries use parameters to prevent SQL injection. |
| `@google/genai` | Gemini LLM provider, recommended for use in Part 5. |
| `typescript`, `@types/*` (dev) | TypeScript is required by the task. |
| `tsx` (dev) | Runs the backend without a separate build step. |

### Frontend

| Library | Justification |
| --- | --- |
| `react`, `react-dom` | React is required by the task. |
| `react-router` | Moves between the pages without reloading, and gives each its own URL. |
| `vite` (dev) | Development server and build tool. It also forwards `/api` requests to the backend, so CORS setup is not needed in development. |
| `typescript`, `@types/*` (dev) | TypeScript is required by the task. |
| `eslint` and plugins (dev) | Finds likely mistakes including misuse of React hooks. |

I did not include state management and UI component library as React's built-in state and a small stylesheet are sufficient for the task's requirements of 2 pages. 

### Docker Images

| Image | Justification |
| --- | --- |
| `postgres:15-alpine` | PostgreSQL is required by the task. |
| `node:24-alpine` | Runs the backend and builds the frontend. Node.js 22 or later is needed by the Gemini library. |
| `nginx:alpine` | Serves the built frontend and forwards `/api` requests to the backend, so the browser only talks to one address and CORS setup is not needed. |

The Alpine versions are used because they are smaller.

## Assumptions

1. Developer name is unique. In the case 2 developers have the same name, they can be mandated to devise a way to differentiate their names e.g. 'Aaron Tan JW' and 'Aaron Tan JJ' or 'Aaron Tan 1' and 'Aaron Tan 2'
2. New tasks start as 'To-do' and unassigned. They can be assigned in Task List page.
3. A parent task and its subtasks can require different skills, as each can be assigned to a different developer.

## Design decisions

### Database

1. Database tables

    Developers and tasks can each have many skills, so I created 2 more tables developers_skills and tasks_skills. I considered sticking to only the 3 tables mentioned in the task, but that would require storing combinations of skills as their own unique skill. This can get expensive as the number of skills increases i.e.: 

    1. Frontend

    2. Backend

    3. Frontend, Backend

    4. ...

### Business Logic

#### Skill checking

- Backend API enforces that an assignee has every skill a task requires.
- Frontend also shows only developers who have every skill a task requires, even if it is not strictly necessary. This is for a better user experience on the frontend.

#### Subtasks

- Subtasks are stored in the same `tasks` table with a non-null `parent_task_id` pointing to the parent.
- They have the same properties and can be nested to any depth. 
- The backend only allows a task to be set to Done if all its subtasks are Done.
- A subtask cannot be reopened while its parent is Done. The parent must be reopened first.

#### Skill identification (LLM)

The LLM is called for each task created without skills. It is provided with, and can only choose from, the current skills from the database. 
If it fails, the task is not saved.

### Containerisation

- The database, backend and frontend each run in their own container, started together with Docker Compose. 
- The backend waits until the database is ready. The tables and seed data are created automatically the first time the database starts, and the data is kept in a volume between restarts.
- The Gemini API key is passed in from .env when the app starts, so it is never stored in an image or in the repo.

## Known limitations

~~1. A subtask's status can be reopened from Done after its parent has already been set to Done.~~ (Fixed: the parent must be reopened first.)