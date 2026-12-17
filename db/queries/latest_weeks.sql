SELECT week_start, hours, status, left(note, 40) AS note
FROM week_logs
WHERE placement_id = 'pl-yusuf'
ORDER BY week_start DESC;