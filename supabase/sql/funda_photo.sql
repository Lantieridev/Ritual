-- Update Los Fundamentalistas del Aire Acondicionado (public and demo rows)
-- with the CC BY-SA 2.0 Indio Solari 2011 portrait and required attribution.
update public.artists
set
  image_url = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Indio_Solari_2011.jpg/3840px-Indio_Solari_2011.jpg',
  image_credit = 'Edgardo Andrés Kevorkian',
  image_license = 'CC BY-SA 2.0',
  image_source_url = 'https://commons.wikimedia.org/wiki/File:Indio_Solari_2011.jpg'
where lower(trim(name)) = 'los fundamentalistas del aire acondicionado';
