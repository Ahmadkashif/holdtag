-- A link that was made is not a patient who was asked. `linked_on` is the day it was made, `asked_on` the day it was sent or opened.
alter table placement add column linked_on text;
-- The deadline in the hospital's written notice. When it is later than the listed days, it counts instead.
alter table placement add column notice_until text;
-- What the hospital still needs for an application: {on, papers, until}.
alter table placement add column missing text;
-- What came before the latest time the application was sent: refusals the patient asked to have looked at again, and papers that were asked for.
alter table placement add column earlier text not null default '[]';
-- The points that a person looked up in the policy before approving it.
alter table hospital add column looked text not null default '[]';

-- Lines of a placement file that were not added, so that the report can name them. Goes with the file.
create table left_out (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  batch_id text not null references batch(id) on delete cascade,
  hospital_id text references hospital(id) on delete set null,
  hospital text not null default '',
  line integer not null,
  ref text not null default '',
  twice integer not null default 0,
  what text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index left_out_workspace on left_out (workspace_id, batch_id);

-- Until now, making a link counted as asking. Without an answer or an opened link, nothing shows that it was sent.
update placement set state = 'linked', linked_on = asked_on, asked_on = null, asked_how = null
where state = 'asked' and asked_how = 'link' and answers is null
  and not exists (select 1 from audit a where a.workspace_id = placement.workspace_id and a.action = 'patient.opened' and a.subject = placement.ref);
