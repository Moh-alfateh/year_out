SELECT u.name AS student,
       p.required_hours,
       COALESCE(sum(w.hours) FILTER (WHERE w.status = 'confirmed'), 0) AS confirmed_hours
FROM placements p
JOIN users u ON u.id = p.student_id
LEFT JOIN week_logs w ON w.placement_id = p.id
GROUP BY u.name, p.required_hours
ORDER BY u.name;