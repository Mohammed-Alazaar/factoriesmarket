-- Factories Market: starter reference data + public read rules for the website.
-- Safe to run once after 001_schema.sql.

insert into countries (code, name_en, name_ar, region, currency) values
  ('JO','Jordan','الأردن','Levant','JOD'),
  ('SA','Saudi Arabia','السعودية','GCC','SAR'),
  ('AE','United Arab Emirates','الإمارات','GCC','AED'),
  ('KW','Kuwait','الكويت','GCC','KWD'),
  ('QA','Qatar','قطر','GCC','QAR'),
  ('BH','Bahrain','البحرين','GCC','BHD'),
  ('OM','Oman','عُمان','GCC','OMR'),
  ('EG','Egypt','مصر','North Africa','EGP'),
  ('TR','Turkey','تركيا','Europe/Asia','TRY'),
  ('IQ','Iraq','العراق','Levant','IQD'),
  ('LB','Lebanon','لبنان','Levant','LBP'),
  ('SY','Syria','سوريا','Levant','SYP'),
  ('PS','Palestine','فلسطين','Levant','ILS'),
  ('LY','Libya','ليبيا','North Africa','LYD'),
  ('MA','Morocco','المغرب','North Africa','MAD'),
  ('TN','Tunisia','تونس','North Africa','TND'),
  ('DZ','Algeria','الجزائر','North Africa','DZD'),
  ('YE','Yemen','اليمن','GCC','YER'),
  ('SD','Sudan','السودان','North Africa','SDG'),
  ('DE','Germany','ألمانيا','EU','EUR'),
  ('GB','United Kingdom','المملكة المتحدة','Europe','GBP'),
  ('US','United States','الولايات المتحدة','North America','USD'),
  ('CN','China','الصين','Asia','CNY'),
  ('IN','India','الهند','Asia','INR')
on conflict (code) do nothing;

insert into categories (slug, name_en, name_ar, sort_order) values
  ('plastics-packaging','Plastics & Packaging','البلاستيك والتغليف',1),
  ('food-beverage','Food & Beverage','الأغذية والمشروبات',2),
  ('building-materials','Building Materials','مواد البناء',3),
  ('textiles-apparel','Textiles & Apparel','النسيج والملابس',4),
  ('chemicals','Chemicals','الكيماويات',5),
  ('metals-steel','Metals & Steel','المعادن والحديد',6),
  ('furniture','Furniture','الأثاث',7),
  ('paper-printing','Paper & Printing','الورق والطباعة',8),
  ('electrical-equipment','Electrical Equipment','المعدات الكهربائية',9),
  ('machinery','Machinery','الآلات',10),
  ('agriculture','Agriculture','الزراعة',11),
  ('health-beauty','Health & Beauty','الصحة والتجميل',12)
on conflict (slug) do nothing;

-- Buying requests marked public and open can be listed on the website (no buyer identity is exposed by the site).
create policy public_open_rfqs on rfqs for select using (status = 'open' and visibility = 'public');
