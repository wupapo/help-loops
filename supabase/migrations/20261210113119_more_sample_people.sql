-- Labeled sample people for the Demo room. is_sample = true: they only loop with each
-- other, never with real people, cannot be liked, and never commit (no fake consent).
insert into people (user_id, name, give, need, is_sample) values
  (null, 'Sample Minji',  'Frontend',     'AI',           true),
  (null, 'Sample Hyun',   'AI',           'Pitching',     true),
  (null, 'Sample Sora',   'Pitching',     'Frontend',     true),
  (null, 'Sample Daniel', 'Korean',       'User testing', true),
  (null, 'Sample Yuna',   'User testing', 'Marketing',    true),
  (null, 'Sample Jae',    'Marketing',    'Korean',       true),
  (null, 'Sample Ari',    'Backend',      'Design',       true),
  (null, 'Sample Kai',    'Design',       'AI',           true),
  (null, 'Sample Hana',   'AI',           'Backend',      true),
  (null, 'Sample Leo',    'Pitching',     'Korean',       true),
  (null, 'Sample Nari',   'Korean',       'Frontend',     true),
  (null, 'Sample Theo',   'Frontend',     'Pitching',     true),
  (null, 'Sample Eun',    'Design',       'Pitching',     true),
  (null, 'Sample Mia',    'User testing', 'Design',       true),
  (null, 'Sample Woo',    'AI',           'Marketing',    true),
  (null, 'Sample Zoe',    'Marketing',    'User testing', true),
  (null, 'Sample Ian',    'Frontend',     'Backend',      true),
  (null, 'Sample Bora',   'Backend',      'Korean',       true),
  (null, 'Sample Sam',    'Pitching',     'AI',           true),
  (null, 'Sample Rina',   'Korean',       'Design',       true);
