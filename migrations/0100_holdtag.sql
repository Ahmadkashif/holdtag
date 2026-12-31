-- One row for each workspace: who patients see, and the wording the agency must show them.
create table agency (
  id text primary key,
  workspace_id text not null unique references organization(id) on delete cascade,
  sender text not null,
  full_name text not null,
  phone text not null,
  email text not null default '',
  address text not null default '',
  wording text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create table hospital (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  state text not null default '',
  nonprofit integer not null default 1,
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  papers text not null default '',
  policy_file text,
  -- What the reader found in the file. A suggestion only.
  reading text,
  -- What a person approved.
  bands text not null default '[]',
  window_days integer not null default 240,
  approved_by text,
  approved_at text,
  form_file text,
  form_map text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index hospital_name on hospital (workspace_id, name collate nocase);

create table batch (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  accounts integer not null,
  created_by text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index batch_workspace on batch (workspace_id, created_at);

create table placement (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  batch_id text references batch(id) on delete cascade,
  hospital_id text not null references hospital(id) on delete cascade,
  ref text not null,
  patient text not null,
  born text not null,
  balance_cents integer not null,
  first_bill text,
  insured integer,
  state text not null default 'new',
  asked_on text,
  asked_how text,
  -- What the patient said, what the approved policy lists for it, and the policy as it was that day.
  answers text,
  answered_at text,
  held_on text,
  sent_on text,
  sent_how text,
  decided_on text,
  owed_cents integer,
  note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index placement_ref on placement (workspace_id, hospital_id, ref);
create index placement_state on placement (workspace_id, state);
