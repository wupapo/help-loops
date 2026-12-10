-- The live room is real people only. Remove the demo sample people added earlier.
delete from people
where is_sample
  and user_id is null
  and name in ('Sample Minji','Sample Hyun','Sample Sora','Sample Daniel','Sample Yuna','Sample Jae',
               'Sample Ari','Sample Kai','Sample Hana','Sample Leo','Sample Nari','Sample Theo',
               'Sample Eun','Sample Mia','Sample Woo','Sample Zoe','Sample Ian','Sample Bora',
               'Sample Sam','Sample Rina');
