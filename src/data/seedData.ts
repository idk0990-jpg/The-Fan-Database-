import { NewsArticle, PersonProfile } from '../types';

export const SEED_PROFILES: PersonProfile[] = [
  {
    id: 'seed-arthur-vance',
    name: 'Arthur Vance',
    profession: 'Actor and screenwriter',
    photos: [
      '/src/assets/images/arthur_vance_portrait_1797005917284.jpg',
      '/src/assets/images/arthur_vance_set_1797005917607.jpg',
    ],
    status: 'deceased',
    birthDate: {
      precision: 'full',
      year: 1925,
      month: 6,
      day: 4,
    },
    birthPlace: 'Chicago, Illinois, United States',
    deathDate: {
      precision: 'full',
      year: 2008,
      month: 10,
      day: 18,
    },
    deathPlace: 'Santa Monica, California, United States',
    overview:
      'Arthur Vance was a celebrated dramatic actor and screenwriter whose five-decade career spanned mid-century repertory theater and post-war European-influenced cinema. Known for understated intensity and razor-sharp dialogue, he won two Critics Guild Awards for his late-career screenplays and co-founded the Pacific Stage Conservatory with longtime partner [[Clara Beaumont]].\n\nHis archival scripts, annotated shooting drafts, and 35mm camera tests remain preserved in the Centennial Cinema Collection.',
    familyMembers:
      'Spouse: [[Clara Beaumont]] (m. 1964–2008)\nSon: [[Julian Vance]]\nGranddaughter: [[Elena Vance]]',
    familyRelations: {
      spouses: '[[Clara Beaumont]] (m. 1964–2008)',
      children: '[[Julian Vance]]',
      otherRelatives: 'Granddaughter: [[Elena Vance]]',
    },
    createdAt: Date.now() - 86400000 * 5,
    updatedAt: Date.now() - 86400000 * 5,
  },
  {
    id: 'seed-clara-beaumont',
    name: 'Clara Beaumont',
    profession: 'Actress and stage director',
    photos: [
      '/src/assets/images/clara_beaumont_portrait_1797005917588.jpg',
      '/src/assets/images/clara_beaumont_theater_1797005918096.jpg',
    ],
    status: 'alive',
    birthDate: {
      precision: 'full',
      year: 1941,
      month: 12,
      day: 11,
    },
    birthPlace: 'Lyon, France',
    overview:
      'Clara Beaumont is an acclaimed French stage director and screen actress renowned for minimalist chamber productions in Paris and London. After debuting at the Théâtre Montparnasse in 1961, she collaborated on seven feature films alongside [[Arthur Vance]] before transitioning primarily to directing classical and contemporary repertory plays.\n\nIn 2026, Beaumont returned to the Parisian stage to direct a limited-run revival celebrating sixty-five years in theater.',
    familyMembers:
      'Spouse: [[Arthur Vance]] (m. 1964–2008)\nSon: [[Julian Vance]]',
    familyRelations: {
      spouses: '[[Arthur Vance]] (m. 1964–2008)',
      children: '[[Julian Vance]]',
    },
    createdAt: Date.now() - 86400000 * 4,
    updatedAt: Date.now() - 86400000 * 4,
  },
];

export const SEED_NEWS: NewsArticle[] = [
  {
    id: 'seed-news-centennial',
    title:
      'Centennial Archive Opens Rare 35mm Exhibition Honoring Arthur Vance',
    coverImage: '/src/assets/images/news_centennial_tribute_1797005918176.jpg',
    extraImages: ['/src/assets/images/arthur_vance_set_1797005917607.jpg'],
    category: 'Retrospective',
    body: 'Curators at the National Film Archive unveiled a newly restored retrospective dedicated to [[Arthur Vance]], bringing together handwritten script pages, production stills, and behind-the-scenes 35mm footage from his landmark 1974 soundstage dramas.\n\nSpeaking at the opening reception, [[Clara Beaumont]] remarked that Vance always believed rehearsals were where cinema truly lived. Several unpublished notebooks donated by [[Julian Vance]] will also remain on public display through the spring season.',
    authorName: 'Editorial Desk',
    createdAt: Date.now() - 3600000 * 14,
  },
  {
    id: 'seed-news-paris-stage',
    title:
      'Clara Beaumont Announces Historic Final Stage Revival in Paris',
    coverImage: '/src/assets/images/news_paris_stage_1797005919464.jpg',
    extraImages: ['/src/assets/images/clara_beaumont_theater_1797005918096.jpg'],
    category: 'Casting',
    body: 'Veteran stage director [[Clara Beaumont]] has confirmed an eight-week winter run of her signature chamber production at the historic Théâtre de l’Odéon, marking a milestone return to the venue where her career began.\n\nRehearsals begin next month with an ensemble cast drawn from alumni of the conservatory she established with [[Arthur Vance]]. Full casting announcements are expected shortly.',
    authorName: 'Theater Wire',
    createdAt: Date.now() - 3600000 * 4,
  },
];
