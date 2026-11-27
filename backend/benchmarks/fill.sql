-- Объёмные тестовые данные для замеров (база polls_bench)
\timing on
INSERT INTO users (password_hash,email,nickname,is_banned,created_at,role_id)
SELECT '!', 'u'||g||'@bench.test', 'user'||g, false, now() - g*interval '1 minute', (SELECT id FROM roles WHERE name='user')
FROM generate_series(1,5000) g;
INSERT INTO polls (slug,title,status,access_mode,visibility,allow_revote,comments_enabled,responses_count,created_at,updated_at,author_id,starts_at,ends_at)
SELECT 'b'||lpad(g::text,7,'0'),
       (ARRAY['Какой','Лучший','Где','Когда','Любимый','Выбор'])[1+g%6]||' '||(ARRAY['кофе','фильм','кот','язык','город','десерт','спорт','праздник'])[1+g%8]||' №'||g,
       CASE WHEN g%10=0 THEN 'draft' WHEN g%3=0 THEN 'active' ELSE 'finished' END,
       'anonymous', CASE WHEN g%5=0 THEN 'link' ELSE 'public' END, false, true,
       (g*7919)%1000, now() - g*interval '30 second', now(),
       (SELECT min(id) FROM users WHERE email LIKE '%@bench.test') + g%5000,
       CASE WHEN g%10=0 THEN now() + (g%100)*interval '1 day' END,
       CASE WHEN g%3=0 AND g%10<>0 THEN now() + (g%50)*interval '1 day' END
FROM generate_series(1,200000) g;
INSERT INTO comments (text,likes_count,created_at,updated_at,author_id,poll_id)
SELECT 'Комментарий '||g, 0, now() - g*interval '5 second', now(),
       (SELECT min(id) FROM users WHERE email LIKE '%@bench.test') + g%5000,
       (SELECT min(id) FROM polls) + g%200000
FROM generate_series(1,600000) g;
INSERT INTO reports (reason,status,created_at,reporter_id,poll_id)
SELECT 'Спам', (ARRAY['new','accepted','rejected','rejected','accepted'])[1+g%5], now() - g*interval '1 minute',
       (SELECT min(id) FROM users WHERE email LIKE '%@bench.test') + g%5000, (SELECT min(id) FROM polls) + g%200000
FROM generate_series(1,100000) g;
INSERT INTO warnings (reason,created_at,user_id)
SELECT 'Нарушение', now() - g*interval '1 minute', (SELECT min(id) FROM users WHERE email LIKE '%@bench.test') + g%5000
FROM generate_series(1,50000) g;
INSERT INTO responses (created_at,updated_at,poll_id,voter_token)
SELECT now() - g*interval '2 second', now(), (SELECT min(id) FROM polls) + g%200000, md5(g::text)::uuid
FROM generate_series(1,800000) g;
VACUUM ANALYZE;
SELECT relname, n_live_tup FROM pg_stat_user_tables WHERE relname IN ('users','polls','comments','reports','warnings','responses') ORDER BY 1;
