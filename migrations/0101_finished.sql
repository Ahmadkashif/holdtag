-- An account is finished once a patient applied, chose not to, or the account was closed. A hospital is finished once its policy was approved.
-- The mark stays after someone takes the step back. Only an owner can delete what has it.
alter table placement add column finished_at text;
alter table hospital add column finished_at text;
create trigger placement_finished after update of state on placement when new.finished_at is null and new.state in ('answered', 'sent', 'free', 'part', 'no', 'withdrawn', 'declined', 'silent', 'passed') begin
  update placement set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id;
end;
create trigger placement_finished_new after insert on placement when new.finished_at is null and new.state in ('answered', 'sent', 'free', 'part', 'no', 'withdrawn', 'declined', 'silent', 'passed') begin
  update placement set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id;
end;
create trigger hospital_finished after update of approved_at on hospital when new.finished_at is null and new.approved_at is not null begin
  update hospital set finished_at = new.approved_at where id = new.id;
end;
create trigger hospital_finished_new after insert on hospital when new.finished_at is null and new.approved_at is not null begin
  update hospital set finished_at = new.approved_at where id = new.id;
end;
-- The history tells us about steps that were taken back before this. Its subject is the account number and the name.
update placement set finished_at = coalesce(answered_at, updated_at) where answered_at is not null or state in ('answered', 'sent', 'free', 'part', 'no', 'withdrawn', 'declined', 'silent', 'passed');
update placement set finished_at = (select min(a.at) from audit a where a.workspace_id = placement.workspace_id and a.subject in (placement.ref || ', ' || placement.patient, placement.ref) and a.action in ('account.held', 'account.declined', 'account.silent', 'account.passed') and a.at >= placement.created_at) where finished_at is null;
update hospital set finished_at = coalesce(approved_at, (select min(a.at) from audit a where a.workspace_id = hospital.workspace_id and a.subject = hospital.name and a.action = 'policy.approved' and a.at >= hospital.created_at));

-- An account as it was before someone took a step back or corrected it. Goes with the account.
create table past_account (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  placement_id text not null references placement(id) on delete cascade,
  was text not null,
  by_name text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index past_account_placement on past_account (workspace_id, placement_id);

-- A policy or form that was replaced or removed, with its file. Goes with the hospital.
create table past_paper (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  hospital_id text not null references hospital(id) on delete cascade,
  kind text not null check (kind in ('policy', 'form')),
  file_id text,
  bands text,
  window_days integer,
  approved_by text,
  approved_at text,
  by_name text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index past_paper_hospital on past_paper (workspace_id, hospital_id);
