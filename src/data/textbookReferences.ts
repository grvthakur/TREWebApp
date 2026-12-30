// Verified Official Textbook & Legally Accessible Literature Reference Register
// Copyright Notice:
// - NCERT/SCERT textbooks are NOT bundled, mirrored, copied, or deep-linked to PDFs.
// - Bibliographic details + instructions guide students to official portals independently.
// - Public-domain literature links point only to reputable repositories (Project Gutenberg / Poetry Foundation).

export type ReferenceCategory = 'ncert' | 'scert' | 'literature' | 'official';

export interface AcademicReference {
  id: string;
  title: string;
  classLabel: string;
  levels: ('6-8' | '9-10' | '11-12')[];
  category: ReferenceCategory;
  authority: string;
  editionStatus: string;
  author?: string;
  keyChapters: string;
  readingGuide: string;
  portalUrl?: string;
  portalLabel: string;
  lessonRoute: string;
  moduleMatch: string[]; // lesson module slugs where this reference is relevant
  permissionNote: string;
  verifiedDate: string;
}

export const ACADEMIC_REFERENCES: AcademicReference[] = [
  {
    id: 'ref-ncert-6-poorvi',
    title: 'Poorvi (Class 6 English)',
    classLabel: 'Class 6',
    levels: ['6-8'],
    category: 'ncert',
    authority: 'NCERT (New Edition, NCF-SE 2023)',
    editionStatus: 'Current Edition',
    keyChapters: 'Fables and Folk Tales, Friendship, Nurturing Nature, Sports and Wellness, Culture and Tradition',
    readingGuide: 'Open the official NCERT Textbook Portal → Select Class VI → Subject English → Book "Poorvi".',
    portalUrl: 'https://ncert.nic.in/textbook.php',
    portalLabel: 'Open Official NCERT Portal',
    lessonRoute: '/study/ncert-scert',
    moduleMatch: ['ncert-scert'],
    permissionNote: 'Bibliographic reference only; not bundled or mirrored.',
    verifiedDate: '2026-12-29',
  },
  {
    id: 'ref-ncert-6-prev',
    title: 'Honeysuckle & A Pact with the Sun',
    classLabel: 'Class 6',
    levels: ['6-8'],
    category: 'ncert',
    authority: 'NCERT',
    editionStatus: 'Previous Edition (Historical / TRE 1–3 Ref)',
    keyChapters: 'Who Did Patrick\'s Homework?, Taro\'s Reward, A Tale of Two Birds, The Friendly Mongoose',
    readingGuide: 'Check ePathshala or DIKSHA archives for historical chapters frequently referenced in previous TRE papers.',
    portalUrl: 'https://epathshala.nic.in/',
    portalLabel: 'Open ePathshala Portal',
    lessonRoute: '/study/ncert-scert',
    moduleMatch: ['ncert-scert'],
    permissionNote: 'Bibliographic reference only; verify edition on official portal.',
    verifiedDate: '2026-12-29',
  },
  {
    id: 'ref-ncert-7-8',
    title: 'Honeycomb, An Alien Hand, Honeydew & It So Happened',
    classLabel: 'Classes 7–8',
    levels: ['6-8'],
    category: 'ncert',
    authority: 'NCERT',
    editionStatus: 'Core Middle School Reference',
    keyChapters: 'Three Questions, The Squirrel, The Best Christmas Present in the World, The Ant and the Cricket, Glimpses of the Past',
    readingGuide: 'Select Class VII or VIII → Subject English on the official NCERT Textbook Portal.',
    portalUrl: 'https://ncert.nic.in/textbook.php',
    portalLabel: 'Open Official NCERT Portal',
    lessonRoute: '/study/ncert-scert',
    moduleMatch: ['ncert-scert'],
    permissionNote: 'Bibliographic reference only; not copied or redistributed.',
    verifiedDate: '2026-12-29',
  },
  {
    id: 'ref-ncert-9-10',
    title: 'Beehive, Moments, First Flight & Footprints Without Feet',
    classLabel: 'Classes 9–10',
    levels: ['9-10'],
    category: 'ncert',
    authority: 'NCERT',
    editionStatus: 'Current Prescribed Secondary Reference',
    keyChapters: 'The Fun They Had, The Road Not Taken, A Letter to God, Nelson Mandela, Dust of Snow, Fire and Ice, The Necklace, Bholi',
    readingGuide: 'Select Class IX or X → Subject English on the official NCERT Textbook Portal.',
    portalUrl: 'https://ncert.nic.in/textbook.php',
    portalLabel: 'Open Official NCERT Portal',
    lessonRoute: '/study/ncert-scert',
    moduleMatch: ['ncert-scert', 'literature'],
    permissionNote: 'Bibliographic reference only; respect NCERT terms of use.',
    verifiedDate: '2026-12-29',
  },
  {
    id: 'ref-ncert-11-12',
    title: 'Hornbill, Snapshots, Flamingo & Vistas',
    classLabel: 'Classes 11–12',
    levels: ['11-12'],
    category: 'ncert',
    authority: 'NCERT',
    editionStatus: 'Current Prescribed Higher Sec. Reference',
    keyChapters: 'The Portrait of a Lady, A Photograph, The Last Lesson, Lost Spring, My Mother at Sixty-Six, Keeping Quiet, The Third Level',
    readingGuide: 'Select Class XI or XII → Subject English Core on the official NCERT Textbook Portal.',
    portalUrl: 'https://ncert.nic.in/textbook.php',
    portalLabel: 'Open Official NCERT Portal',
    lessonRoute: '/study/ncert-scert',
    moduleMatch: ['ncert-scert', 'literature'],
    permissionNote: 'Bibliographic reference only; not bundled in this application.',
    verifiedDate: '2026-12-29',
  },
  {
    id: 'ref-scert-bihar',
    title: 'Bihar SCERT English Textbooks (Radiance, Panorama, Rainbow, Story of English)',
    classLabel: 'Classes 6–12',
    levels: ['6-8', '9-10', '11-12'],
    category: 'scert',
    authority: 'Bihar SCERT / BSTBPC',
    editionStatus: 'State Prescribed Reference',
    keyChapters: 'Radiance (6–8), Panorama (9–10), Rainbow Part I & II (11–12), Story of English (11–12)',
    readingGuide: 'Use the official DIKSHA portal or Bihar SCERT/BSTBPC resources to access authorized chapters.',
    portalUrl: 'https://diksha.gov.in/',
    portalLabel: 'Open DIKSHA Portal',
    lessonRoute: '/study/ncert-scert',
    moduleMatch: ['ncert-scert', 'literature'],
    permissionNote: 'Official portal reference only; state copyright applies.',
    verifiedDate: '2026-12-29',
  },
  {
    id: 'ref-lit-shakespeare',
    title: 'Complete Works of William Shakespeare (Hamlet, Macbeth, Tempest, Sonnets)',
    classLabel: 'Classes 11–12 / PG',
    levels: ['9-10', '11-12'],
    category: 'literature',
    authority: 'Project Gutenberg (US Public Domain)',
    editionStatus: 'Public Domain Classic',
    author: 'William Shakespeare',
    keyChapters: 'Tragedies, Comedies, Dramatic Monologues & Sonnet Sequence',
    readingGuide: 'Verify jurisdiction copyright status before republishing; free for personal reading.',
    portalUrl: 'https://www.gutenberg.org/ebooks/author/65',
    portalLabel: 'Browse on Project Gutenberg',
    lessonRoute: '/study/literature',
    moduleMatch: ['literature', 'terms'],
    permissionNote: 'External public-domain repository (verify local jurisdiction).',
    verifiedDate: '2026-12-29',
  },
  {
    id: 'ref-lit-poetry',
    title: 'English Poetry Archive (Wordsworth, Keats, Shelley, Tennyson, Browning, Frost)',
    classLabel: 'Classes 9–12 / PG',
    levels: ['9-10', '11-12'],
    category: 'literature',
    authority: 'Poetry Foundation',
    editionStatus: 'Authoritative Literary Reference',
    keyChapters: 'Romantic, Victorian & Modern Poems, Poetic Devices & Author Biographies',
    readingGuide: 'Use Poetry Foundation for verified poem texts, biographical context, and poetic terms.',
    portalUrl: 'https://www.poetryfoundation.org/',
    portalLabel: 'Visit Poetry Foundation',
    lessonRoute: '/study/literature',
    moduleMatch: ['literature', 'terms'],
    permissionNote: 'External reference link; individual poem copyrights apply.',
    verifiedDate: '2026-12-29',
  },
  {
    id: 'ref-lit-austen-dickens',
    title: 'Classic Novels (Jane Austen, Charles Dickens, Thomas Hardy)',
    classLabel: 'Classes 11–12 / PG',
    levels: ['11-12'],
    category: 'literature',
    authority: 'Project Gutenberg (US Public Domain)',
    editionStatus: 'Public Domain Classic',
    keyChapters: 'Pride and Prejudice, Great Expectations, Oliver Twist, Tess of the d\'Urbervilles',
    readingGuide: 'Search the exact author/novel title on Project Gutenberg for free personal reading.',
    portalUrl: 'https://www.gutenberg.org/',
    portalLabel: 'Open Project Gutenberg',
    lessonRoute: '/study/literature',
    moduleMatch: ['literature'],
    permissionNote: 'External public-domain repository (US public domain).',
    verifiedDate: '2026-12-29',
  },
  {
    id: 'ref-official-bpsc',
    title: 'Official BPSC Recruitment Notifications & Syllabus Portal',
    classLabel: 'All Levels (6–12)',
    levels: ['6-8', '9-10', '11-12'],
    category: 'official',
    authority: 'Bihar Public Service Commission',
    editionStatus: 'Authoritative Official Source',
    keyChapters: 'TRE Notifications, Corrigenda, Official Final Answer Keys & Syllabus PDFs',
    readingGuide: 'Always verify TRE-4.0 final dates, exam pattern, and negative marking directly on BPSC.',
    portalUrl: 'https://www.bpsc.bih.nic.in/',
    portalLabel: 'Visit Official BPSC Portal',
    lessonRoute: '/syllabus',
    moduleMatch: ['exam-info', 'syllabus-detail'],
    permissionNote: 'Official government website.',
    verifiedDate: '2026-12-29',
  },
];

export function getReferencesForModule(moduleSlug: string): AcademicReference[] {
  return ACADEMIC_REFERENCES.filter((r) => r.moduleMatch.includes(moduleSlug));
}
