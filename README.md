## Assumptions
1. Developer name is unique. In the case 2 developers have the same name, they can be mandated to devise a way to differentiate their names, as is the case in existing implementations in GitHub, JIRA etc. e.g. 'Aaron Tan JW' and 'Aaron Tan JJ' or 'Aaron Tan 1' and Aaron Tan 2'

## Design decisions
### Database
Developers and tasks can each have many skills, so I created 2 more tables developer_skills and task_skills. 
I considered sticking to only the 3 tables mentioned in the task, but that would require storing combinations of skills as their own unique skill. This can get expensive as the number of skils increases i.e.: 
1. Frontend
2. Backend
3. Frontend, Backend
4. ...
