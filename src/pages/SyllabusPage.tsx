import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen, CheckCircle2, ChevronDown, ChevronUp, Download, ExternalLink, Layers, Printer,
} from 'lucide-react';
import { contentService } from '../services/contentService';
import { downloadSyllabusPdf } from '../services/pdfService';
import { db } from '../storage/db';
import type { SyllabusItem } from '../types';

interface SyllabusDetail {
  subtopics: string[];
  estHours: string;
  source: string;
  officialUrl?: string;
  officialLabel?: string;
}

const DEPTH_DETAIL: Record<string, SyllabusDetail> = {
  'SYL-01': {
    subtopics: [
      'Basic Hindi grammar: संधि, समास, उपसर्ग-प्रत्यय, विलोम, पर्यायवाची, मुहावरे एवं लोकोक्तियाँ, वर्तनी शुद्धि, वाक्य शुद्धि, तत्सम-तद्भव एवं अलंकार (मूल स्तर)',
      'Basic English grammar: Articles, prepositions, subject–verb concord, tenses, spellings, synonyms/antonyms, one-word substitution & simple sentence usage',
      'Pass threshold: 30% (9 out of 30 marks) required to qualify; Part-I marks are not added to the final merit score (8 English + 22 Hindi split treated as provisional based on prior cycles)',
    ],
    estHours: '18–25 hrs',
    source: 'BPSC TRE Advt. (Part-I Qualifying Language — Confirmed pass rule; exact language split provisional)',
    officialUrl: 'https://bpsc.bihar.gov.in/',
    officialLabel: 'BPSC Official Portal',
  },
  'SYL-02': {
    subtopics: [
      'Elementary Mathematics: Number system, simplification, percentage, profit & loss, simple & compound interest, ratio & proportion, average, time & work, time/speed/distance, algebra & mensuration basics',
      'General Mental Ability / Reasoning: Number & letter series, coding–decoding, analogy, classification, blood relations, direction sense, syllogism & basic data interpretation',
    ],
    estHours: '35–42 hrs',
    source: 'BPSC TRE Advt. (Part-II General Studies, shared 40-mark merit paper — Confirmed)',
  },
  'SYL-03': {
    subtopics: [
      'General Science (NCERT Class 6–10 level): Physics (light, electricity, force, heat), Chemistry (acids/bases, metals, carbon compounds), Biology (cell, nutrition, diseases, ecology)',
      'Indian National Movement (1857–1947): Revolt of 1857, INC sessions, Gandhian movements, revolutionary phase & constitutional milestones',
      'Indian Geography & Environmental Studies: Physiography, rivers, monsoon, soils, crops, national parks & biodiversity',
      'Indian Polity & Constitution: Preamble, Fundamental Rights & Duties, Parliament, President, Judiciary & Panchayati Raj',
    ],
    estHours: '35–43 hrs',
    source: 'BPSC TRE Advt. (Part-II General Studies — Confirmed)',
  },
  'SYL-04': {
    subtopics: [
      'Bihar History & Culture: Ancient Magadha, Maurya & Gupta periods, Nalanda/Vikramshila, 1857 Bihar leaders (Kunwar Singh), Champaran Satyagraha & folk arts (Madhubani, Chhath)',
      'Bihar Geography & Census 2011: Rivers (Ganga, Kosi, Gandak, Son), divisions/districts, literacy, sex ratio, density & GI-tagged products',
      'Verified Current Affairs (Dec 2025 – Dec 2026+): National/international events, Bihar Budget 2026–27, major awards (Nobel, Booker, Sahitya Akademi) & appointments',
    ],
    estHours: '20–25 hrs',
    source: 'BPSC TRE Advt. + Verified Official Releases (Dec 2026)',
  },
  'SYL-05': {
    subtopics: [
      'Parts of Speech & Nouns (types, number, gender, case, possessive rules)',
      'Pronouns & Antecedent Agreement (personal, relative, reflexive, indefinite)',
      'Adjectives, Determiners & Degrees of Comparison (OSASCOMP order, Latin comparatives)',
      'Adverbs & Inversion Rules (types, position, MPT order, confusable pairs, negative inversion)',
      'Verbs, Auxiliaries & Modals (transitive/intransitive, primary & modal auxiliaries)',
      'Tenses, Aspects & Sequence of Tenses',
      'Subject–Verb Agreement (Concord), Articles (A, An, The & Zero Article) & Fixed Prepositions',
    ],
    estHours: '32–40 hrs',
    source: 'SCERT/NCERT + Graduation Standard (Confirmed Core Grammar)',
  },
  'SYL-06': {
    subtopics: [
      'Conjunctions & Correlative Pairs (either…or, neither…nor, hardly…when, no sooner…than)',
      'Active & Passive Voice (tense rules, modals, imperatives, double-object & prepositional verbs)',
      'Direct & Indirect Speech / Narration (tense backshift, pronouns, questions, commands, exclamations)',
      'Phrases & Clauses Analysis (noun, adjective, adverb clauses; phrase vs. clause tests)',
      'Non-Finite Verbs (infinitives, bare infinitives, gerunds, present/past participles)',
      'Simple, Compound, Complex & Sentence Transformation',
      'Conditionals (Types 0–3, mixed), Subjunctive Mood & Question Tags',
      'Punctuation, Writing Mechanics & Integrated Error Detection / Sentence Improvement',
    ],
    estHours: '28–35 hrs',
    source: 'SCERT/NCERT + Graduation Standard (Confirmed Core Grammar)',
  },
  'SYL-07': {
    subtopics: [
      'Synonyms & Antonyms (contextual & exam-high-frequency words)',
      'One-Word Substitutions & Foreign Expressions in English',
      'Idioms, Phrases & Proverbs in standard usage',
      'Phrasal Verbs (separable, inseparable, prepositional)',
      'Spellings, Homophones, Homonyms & Commonly Confused Word Pairs',
      'Word Formation: Prefixes, suffixes, roots & collocations',
    ],
    estHours: '40–50 hrs',
    source: 'SCERT/NCERT + Standard Competitive Lexis (Confirmed)',
  },
  'SYL-08': {
    subtopics: [
      'Factual, inferential & vocabulary-in-context prose passages',
      'Author tone, attitude, central theme & logical structure',
      'Unseen poetry comprehension: imagery, mood, speaker & poetic devices',
      'Time-efficient skimming, scanning & distractor elimination (Options A–E)',
    ],
    estHours: '25–30 hrs',
    source: 'Verified TRE 1.0–3.0 Official Papers (Confirmed)',
  },
  'SYL-09': {
    subtopics: [
      'Bihar SCERT: Radiance Part-I (Class 6), Radiance Part-II (Class 7), Radiance Part-III (Class 8)',
      'NCERT: Honeycomb & An Alien Hand (Class 7), Honeydew & It So Happened (Class 8), Honeysuckle & A Pact with the Sun (Class 6)',
      'Chapter-wise focus: Prose/poetry authors, central themes, characters, moral messages, vocabulary & literary devices',
    ],
    estHours: '30–36 hrs',
    source: 'Bihar SCERT & NCERT Official Textbooks (Classes 6–8)',
  },
  'SYL-10': {
    subtopics: [
      'Bihar SCERT: Panorama Part-I (Class 9) & Panorama Part-II (Class 10)',
      'NCERT: Beehive & Moments (Class 9), First Flight & Footprints Without Feet (Class 10)',
      'Chapter-wise focus: Authors/poets, plot events, key quotes, character sketches, figures of speech & contextual grammar',
    ],
    estHours: '30–36 hrs',
    source: 'Bihar SCERT & NCERT Official Textbooks (Classes 9–10)',
  },
  'SYL-11': {
    subtopics: [
      'Bihar SCERT: Rainbow Part-I (Class 11), Rainbow Part-II (Class 12) & Story of English (Classes 11–12)',
      'NCERT: Hornbill & Snapshots (Class 11), Flamingo & Vistas (Class 12)',
      'Chapter-wise focus: Textual analysis, quotations, Indian & British prose/poetry traditions & literary history from Story of English',
    ],
    estHours: '30–38 hrs',
    source: 'Bihar SCERT & NCERT Official Textbooks (Classes 11–12)',
  },
  'SYL-12': {
    subtopics: [
      'Old & Middle English (Beowulf, Chaucer), Renaissance & Early Tudor',
      'Elizabethan Age & William Shakespeare (tragedies, comedies, romances, sonnets)',
      'Jacobean, Metaphysical & Cavalier Poetry; Puritan, Commonwealth & Restoration Age',
      'Neoclassical, Augustan & Age of Sensibility',
      'The Romantic Age (Wordsworth, Coleridge, Keats, Shelley, Byron, Jane Austen)',
      'The Victorian Age (Tennyson, Browning, Arnold, Dickens, Hardy, Brontës, George Eliot)',
      'Modernist, Postmodern, American & Indian English Literature (major works, characters & dates)',
    ],
    estHours: '55–70 hrs',
    source: 'Verified TRE 1–3 PGT Papers (Provisional for 9–10; High Weight for 11–12)',
  },
  'SYL-13': {
    subtopics: [
      'Figures of Speech: Simile, metaphor, personification, apostrophe, alliteration, assonance, hyperbole, oxymoron, paradox, irony, synecdoche, metonymy, onomatopoeia & pun',
      'Literary Genres & Forms: Sonnet (Petrarchan/Shakespearean), ode, elegy, ballad, epic, mock-epic, satire, lyric, pastoral & drama',
      'Dramatic & Narrative Devices: Soliloquy, aside, dramatic monologue, stream of consciousness, foreshadowing, catharsis & tragic flaw (hamartia)',
    ],
    estHours: '15–20 hrs',
    source: 'Verified TRE 1–3 Official Papers (Provisional)',
  },
  'SYL-14': {
    subtopics: [
      'Classical to Postcolonial Literary Criticism & Theory (Aristotle, Longinus, Sidney, Dryden, Johnson, Wordsworth, Coleridge, Arnold, Eliot, New Criticism, Structuralism, Deconstruction, Feminism, Postcolonialism)',
      'Phonetics & IPA: 44 English speech sounds (20 vowels, 24 consonants), place/manner of articulation, syllable structure, word stress & intonation',
      'Prosody & Meter: Iamb, trochee, anapaest, dactyl, spondee, blank verse, heroic couplet, Spenserian stanza, terza rima & scansion',
    ],
    estHours: '35–45 hrs',
    source: 'Historical TRE 2.0 / 3.0 Classes 11–12 Official Papers',
  },
  'SYL-15': {
    subtopics: [
      'Approaches & Methods: Grammar–Translation, Direct Method, Audio-Lingual, Communicative Language Teaching (CLT) & Bilingual Method',
      'LSRW Skills, Lesson Planning, Remedial Teaching & CCE / Evaluation basics',
    ],
    estHours: '5–8 hrs (Optional)',
    source: 'Supplementary Reference Only (not explicitly prescribed in core TRE notification)',
  },
};

function completionKey(itemId: string, levelFilter: string): string {
  return levelFilter === 'ALL' ? itemId : `${itemId}::${levelFilter}`;
}

export const SyllabusPage: React.FC = () => {
  const [items, setItems] = useState<SyllabusItem[]>([]);
  const [lvl, setLvl] = useState<'ALL' | '6-8' | '9-10' | '11-12'>('ALL');
  // Collapsed set: EMPTY by default so every topic & subtopic is immediately visible!
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    contentService.getSyllabus().then(setItems).catch(() => {});
    db.completed
      .where('kind')
      .equals('syllabus')
      .toArray()
      .then((arr) => setDoneIds(new Set(arr.map((a) => a.id))));
  }, []);

  const filtered = useMemo(
    () => (lvl === 'ALL' ? items : items.filter((it) => it.levels.includes(lvl))),
    [items, lvl],
  );

  // Group by subject preserving syllabus order
  const subjectGroups = useMemo(() => {
    const map = new Map<string, SyllabusItem[]>();
    for (const it of filtered) {
      const list = map.get(it.subject) ?? [];
      list.push(it);
      map.set(it.subject, list);
    }
    return Array.from(map.entries()).map(([subject, list]) => ({
      subject,
      slug: `syl-subj-${subject.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      items: list,
    }));
  }, [filtered]);

  const isTopicDone = (it: SyllabusItem): boolean => {
    if (lvl === 'ALL') {
      // Completed if explicitly marked for ALL or for every applicable level
      if (doneIds.has(it.id)) return true;
      return it.levels.length > 0 && it.levels.every((lv) => doneIds.has(`${it.id}::${lv}`));
    }
    return doneIds.has(completionKey(it.id, lvl)) || doneIds.has(it.id);
  };

  const toggleDone = async (it: SyllabusItem) => {
    const key = completionKey(it.id, lvl);
    const next = new Set(doneIds);
    if (isTopicDone(it)) {
      await db.completed.delete(key);
      next.delete(key);
      if (lvl === 'ALL') {
        for (const lv of it.levels) {
          const lk = `${it.id}::${lv}`;
          await db.completed.delete(lk);
          next.delete(lk);
        }
      } else if (doneIds.has(it.id)) {
        // Split legacy shared mark into remaining levels so unchecking one level doesn't wipe others
        await db.completed.delete(it.id);
        next.delete(it.id);
        for (const lv of it.levels) {
          if (lv !== lvl) {
            const lk = `${it.id}::${lv}`;
            await db.completed.put({ id: lk, kind: 'syllabus', completedAt: Date.now() });
            next.add(lk);
          }
        }
      }
    } else {
      await db.completed.put({ id: key, kind: 'syllabus', completedAt: Date.now() });
      next.add(key);
    }
    setDoneIds(next);
  };

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const collapseAll = () => setCollapsedIds(new Set(filtered.map((f) => f.id)));
  const expandAll = () => setCollapsedIds(new Set());

  const completedCount = filtered.filter((f) => isTopicDone(f)).length;
  const pct = filtered.length ? Math.round((completedCount / filtered.length) * 100) : 0;
  const allCollapsed = filtered.length > 0 && collapsedIds.size >= filtered.length;

  const jumpToSubject = (slug: string) => {
    const el = document.getElementById(slug);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-5">
      {/* Header & Level Filters */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Complete Official Syllabus Explorer</h1>
          <p className="text-xs text-muted mt-0.5">
            Every subject, topic, and subtopic is expanded by default for uninterrupted reading.
            Completion is tracked independently per teaching level. Last verified: Dec 2026.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {([['ALL', 'All Levels'], ['6-8', 'Classes 6–8'], ['9-10', 'Classes 9–10'], ['11-12', 'Classes 11–12']] as const).map(([v, l]) => (
            <button
              key={v}
              onClick={() => setLvl(v)}
              className={lvl === v ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}
            >
              {l}
            </button>
          ))}
          <button
            onClick={() => downloadSyllabusPdf(filtered, lvl === 'ALL' ? 'All_Levels_6-12' : `Classes_${lvl}`)}
            className="btn-teal py-1.5 px-3 text-xs"
          >
            <Download className="w-3.5 h-3.5" /> Full Syllabus PDF
          </button>
          <button onClick={() => window.print()} className="btn-ghost py-1.5 px-3 text-xs">
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>

      {/* Progress Summary & Optional Collapse/Expand All */}
      <div className="card p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <span>
            {lvl === 'ALL' ? 'All Levels (6–12)' : `Classes ${lvl}`} Coverage:{' '}
            <b>{completedCount} / {filtered.length}</b> topics completed ({pct}%)
          </span>
          <button
            onClick={allCollapsed ? expandAll : collapseAll}
            className="btn-ghost py-1 px-2.5 text-[11px]"
          >
            {allCollapsed ? <><ChevronDown className="w-3.5 h-3.5" /> Expand All</> : <><ChevronUp className="w-3.5 h-3.5" /> Collapse All</>}
          </button>
        </div>
        <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--elevated)' }}>
          <div className="h-full bg-indigo-600 transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* Sticky Subject Navigation Index */}
      {subjectGroups.length > 1 && (
        <nav
          aria-label="Syllabus subjects"
          className="sticky top-14 z-20 card px-3 py-2 flex items-center gap-1.5 overflow-x-auto backdrop-blur"
          style={{ backgroundColor: 'var(--header-bg)' }}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted shrink-0 mr-1">Subjects:</span>
          {subjectGroups.map((g) => (
            <button
              key={g.slug}
              onClick={() => jumpToSubject(g.slug)}
              className="btn-ghost py-1 px-2.5 text-xs whitespace-nowrap shrink-0"
            >
              {g.subject} ({g.items.length})
            </button>
          ))}
        </nav>
      )}

      {/* Fully Expanded Subject & Topic Sections */}
      <div className="space-y-6">
        {subjectGroups.map((group) => (
          <section key={group.slug} id={group.slug} className="scroll-mt-32 space-y-3">
            <div className="flex items-center justify-between border-b-2 border-indigo-500/40 pb-1.5">
              <h2 className="text-lg font-bold text-indigo-800 dark:text-indigo-200 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-600 shrink-0" />
                {group.subject}
              </h2>
              <span className="text-xs font-semibold text-muted">
                {group.items.filter((i) => isTopicDone(i)).length}/{group.items.length} done
              </span>
            </div>

            <div className="space-y-3">
              {group.items.map((it) => {
                const isCollapsed = collapsedIds.has(it.id);
                const isDone = isTopicDone(it);
                const det = DEPTH_DETAIL[it.id];
                return (
                  <article key={it.id} className="card overflow-hidden">
                    {/* Topic Header */}
                    <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <CheckCircle2
                          className={`w-5 h-5 shrink-0 mt-0.5 ${isDone ? 'text-emerald-600' : 'text-slate-300 dark:text-slate-600'}`}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className="badge-theme text-[11px] font-bold px-2 py-0.5 rounded uppercase">
                              {it.status}
                            </span>
                            <span className="text-[11px] font-semibold text-muted">
                              Levels: {it.levels.join(', ')} &middot; Priority: {it.priority}
                            </span>
                            {det && (
                              <span className="text-[11px] text-muted">
                                &middot; Est. {det.estHours}
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-bold leading-snug">{it.topic}</h3>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => toggleDone(it)}
                          className={isDone ? 'btn-teal py-1 px-2.5 text-xs' : 'btn-ghost py-1 px-2.5 text-xs'}
                        >
                          {isDone ? 'Completed' : 'Mark Done'}
                        </button>
                        <button
                          onClick={() => toggleCollapse(it.id)}
                          className="btn-ghost p-1.5"
                          aria-label={isCollapsed ? `Expand ${it.topic}` : `Collapse ${it.topic}`}
                          title={isCollapsed ? 'Expand subtopics' : 'Collapse subtopics'}
                        >
                          {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Subtopics, Sources & Links — VISIBLE BY DEFAULT */}
                    {!isCollapsed && det && (
                      <div
                        className="px-5 pb-4 pt-3 border-t space-y-3 text-sm"
                        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--elevated)' }}
                      >
                        <div>
                          <div className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mb-1.5">
                            Complete Subtopics to Cover
                          </div>
                          <ul className="list-disc pl-5 space-y-1.5 leading-relaxed">
                            {det.subtopics.map((st, idx) => (
                              <li key={idx}>{st}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted pt-1">
                          <span><b>Source Basis:</b> {det.source}</span>
                          {det.officialUrl && (
                            <a
                              href={det.officialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
                            >
                              {det.officialLabel || 'Official Reference'} <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <Link to={it.lessonRoute} className="btn-primary py-1.5 px-3 text-xs">
                            <BookOpen className="w-3.5 h-3.5" /> Study Material
                          </Link>
                          <Link
                            to={`/topic-practice?section=${encodeURIComponent(it.practiceSlug || 'grammar')}${lvl !== 'ALL' ? `&level=${encodeURIComponent(lvl)}` : ''}&topic=${encodeURIComponent(it.topic)}`}
                            className="btn-teal py-1.5 px-3 text-xs"
                          >
                            <Layers className="w-3.5 h-3.5" /> Topic-Wise Practice
                          </Link>
                          <Link to="/pyq" className="btn-ghost py-1.5 px-3 text-xs">
                            View Related PYQs
                          </Link>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
