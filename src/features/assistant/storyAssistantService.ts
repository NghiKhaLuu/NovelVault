import { getCurrentVault } from '../../core/db/vaultManager';
import { getChaptersByStory } from '../chapters/chapterService';
import { getCharactersByStory } from '../characters/characterService';
import { getWorldsByStory } from '../worlds/worldService';
import { getEvents } from '../timeline/timelineService';

export interface AssistantHit {
  type: 'chapter' | 'character' | 'world' | 'event' | 'glossary';
  title: string;
  snippet: string;
  id: string;
}

/**
 * Tìm kiếm offline đơn giản nhưng hiệu quả trên toàn bộ dữ liệu truyện.
 * Có thể nâng cấp lên FTS5 sau.
 */
export async function searchStoryContent(
  storyId: string,
  query: string
): Promise<AssistantHit[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 1) return [];

  const hits: AssistantHit[] = [];
  const [chapters, characters, worlds, events] = await Promise.all([
    getChaptersByStory(storyId),
    getCharactersByStory(storyId),
    getWorldsByStory(storyId),
    getEvents(storyId),
  ]);

  // Nhân vật
  for (const c of characters) {
    const hay = `${c.name} ${c.bio || ''} ${c.appearance || ''} ${c.personality || ''}`.toLowerCase();
    if (hay.includes(q)) {
      hits.push({
        type: 'character',
        title: c.name,
        snippet: (c.bio || c.appearance || 'Nhân vật').slice(0, 120),
        id: c.id,
      });
    }
  }

  // Chương – tìm trong nội dung
  for (const ch of chapters) {
    const content = (ch.content || '').toLowerCase();
    const idx = content.indexOf(q);
    if (idx >= 0 || ch.title.toLowerCase().includes(q)) {
      const start = Math.max(0, idx - 40);
      const snippet = (ch.content || '').slice(start, start + 140).replace(/\n/g, ' ');
      hits.push({
        type: 'chapter',
        title: `Chương ${ch.chapter_number}: ${ch.title}`,
        snippet: snippet || ch.title,
        id: ch.id,
      });
    }
  }

  // Thế giới
  for (const w of worlds) {
    if (`${w.name} ${w.description || ''}`.toLowerCase().includes(q)) {
      hits.push({
        type: 'world',
        title: w.name,
        snippet: (w.description || '').slice(0, 120),
        id: w.id,
      });
    }
  }

  // Sự kiện
  for (const e of events) {
    if (`${e.title} ${e.description || ''}`.toLowerCase().includes(q)) {
      hits.push({
        type: 'event',
        title: e.title,
        snippet: (e.description || e.event_date || '').slice(0, 120),
        id: e.id,
      });
    }
  }

  return hits.slice(0, 20);
}

/** Trả lời câu hỏi đơn giản dạng rule-based offline */
export async function askStoryQuestion(
  storyId: string,
  question: string
): Promise<string> {
  const q = question.toLowerCase();
  const hits = await searchStoryContent(storyId, extractKeywords(question));

  if (q.includes('xuất hiện') || q.includes('chương nào')) {
    const chapterHits = hits.filter((h) => h.type === 'chapter');
    if (chapterHits.length) {
      return `Tìm thấy trong:\n` + chapterHits.map((h) => `• ${h.title}`).join('\n');
    }
  }

  if (hits.length === 0) {
    return 'Không tìm thấy thông tin liên quan trong dữ liệu truyện hiện tại.';
  }

  return hits
    .map((h) => `【${typeLabel(h.type)}】 ${h.title}\n${h.snippet}`)
    .join('\n\n');
}

function extractKeywords(text: string): string {
  // Lấy các từ dài hơn 1 ký tự, bỏ stopword đơn giản
  return text
    .replace(/[?؟！!.,]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .slice(0, 4)
    .join(' ');
}

function typeLabel(t: string) {
  switch (t) {
    case 'chapter': return 'Chương';
    case 'character': return 'Nhân vật';
    case 'world': return 'Thế giới';
    case 'event': return 'Sự kiện';
    default: return t;
  }
}