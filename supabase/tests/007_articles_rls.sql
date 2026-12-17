-- Checks that unpublished articles are never readable by the public (anon) role.
-- Run on a TEST database only (it inserts and then deletes sample rows):
--   psql "$TEST_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/007_articles_rls.sql
-- Prints "articles RLS: all checks passed" or stops with an error.
begin;
insert into blog_clusters(id, name, slug, status) values ('00000000-0000-0000-0000-0000000000c1', 'RLS test', 'rls-test-cluster', 'active');
insert into blog_articles(id, cluster_id, status, primary_keyword) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'draft', 'rls test draft'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'in_review', 'rls test review'),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000c1', 'approved', 'rls test approved'),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000c1', 'published', 'rls test published');
insert into blog_articles(id, cluster_id, status, primary_keyword, scheduled_at) values
  ('00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-0000000000c1', 'scheduled', 'rls test future', now() + interval '1 day');
insert into blog_article_translations(article_id, language, title, slug)
  select id, 'en', primary_keyword, replace(primary_keyword, ' ', '-') from blog_articles where cluster_id = '00000000-0000-0000-0000-0000000000c1';
insert into blog_article_sources(article_id, ref_number, source_title, source_url, notes)
  select id, 1, 's', 'https://example.com/p', 'private note' from blog_articles where cluster_id = '00000000-0000-0000-0000-0000000000c1';
insert into blog_article_keywords(cluster_id, keyword, language) values ('00000000-0000-0000-0000-0000000000c1', 'rls kw', 'en');

set local role anon;
do $$
declare n int;
begin
  select count(*) into n from blog_article_translations where slug like 'rls-test-%';
  if n <> 1 then raise exception 'anon sees % translations, expected only the published one', n; end if;
  select count(*) into n from blog_articles where id::text like '00000000-0000-0000-0000-0000000000d%';
  if n <> 1 then raise exception 'anon sees % articles, expected 1', n; end if;
  select count(*) into n from blog_article_sources where source_title = 's';
  if n <> 1 then raise exception 'anon sees % sources, expected 1', n; end if;
  begin
    perform notes from blog_article_sources limit 1;
    raise exception 'anon can read private source notes';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from blog_article_keywords limit 1;
    raise exception 'anon can read the keyword map';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from blog_article_revisions limit 1;
    raise exception 'anon can read revisions';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into blog_articles(cluster_id) values ('00000000-0000-0000-0000-0000000000c1');
    raise exception 'anon can create articles';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

do $$
begin
  begin
    delete from blog_articles where id = '00000000-0000-0000-0000-0000000000d4';
    raise exception 'a published article could be deleted';
  exception when raise_exception then
    if sqlerrm like 'a published%' then raise; end if;
  end;
end $$;

select 'articles RLS: all checks passed' as result;
rollback;
