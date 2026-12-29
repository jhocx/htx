CREATE TABLE developers (
    id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        TEXT NOT NULL UNIQUE
);

CREATE TABLE skills (
    id      INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name    TEXT NOT NULL UNIQUE
);

CREATE TABLE tasks (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title           TEXT NOT NULL,
    assignee_id     INT REFERENCES developers(id),
    status          TEXT NOT NULL CHECK (status IN ('To-do', 'In Progress', 'Done')),
    parent_task_id  INT REFERENCES tasks(id)
);

CREATE TABLE developers_skills (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    developer_id    INT NOT NULL REFERENCES developers(id),
    skill_id        INT NOT NULL REFERENCES skills(id),
    UNIQUE (developer_id, skill_id)
);

CREATE TABLE tasks_skills (
    id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    task_id     INT NOT NULL REFERENCES tasks(id),
    skill_id    INT NOT NULL REFERENCES skills(id),
    UNIQUE (task_id, skill_id)
);