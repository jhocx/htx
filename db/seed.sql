INSERT INTO skills (name) VALUES ('Frontend'), ('Backend');

INSERT INTO developers (name) VALUES ('Alice'), ('Bob'), ('Carol'), ('Dave');

INSERT INTO developers_skills (developer_id, skill_id) 
SELECT d.id, s.id FROM 
(VALUES ('Alice', 'Frontend'), ('Bob', 'Backend'), ('Carol', 'Frontend'), ('Carol', 'Backend'), ('Dave', 'Backend')) AS 
v(developer, skill)
JOIN developers d on d.name = v.developer
JOIN skills s on s.name = v.skill