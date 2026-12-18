-- 008: let admins delete any article permanently, including published or archived ones.
-- Writers and reviewers still can only delete drafts that were never published; everyone else archives.
-- Safe to run again.

-- The guard trigger now steps aside when the delete runs through admin_delete_article().
create or replace function blog_articles_guard_delete() returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('tawreedy.admin_article_delete', true), '') = 'on' then
    return old;
  end if;
  if old.published_at is not null or old.status in ('approved','scheduled','published') then
    raise exception 'Article % has been approved or published; archive it instead of deleting it', old.id;
  end if;
  return old;
end $$;

-- Permanently deletes one article with its translations, sources, claims, FAQs, links and revisions.
-- Keywords that targeted it are kept and unlinked. Only the site's server (service role) or an admin may call it.
create or replace function admin_delete_article(a_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not is_admin() and session_user not in ('postgres', 'supabase_admin') then
    raise exception 'Only admins can delete articles permanently';
  end if;
  perform set_config('tawreedy.admin_article_delete', 'on', true);
  delete from blog_articles where id = a_id;
  get diagnostics n = row_count;
  perform set_config('tawreedy.admin_article_delete', 'off', true);
  return n > 0;
end $$;

revoke all on function admin_delete_article(uuid) from public, anon;
grant execute on function admin_delete_article(uuid) to authenticated, service_role;
