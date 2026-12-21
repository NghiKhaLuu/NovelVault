import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { getStoryById } from '../stories/storyService';
import { getChaptersByStory } from '../chapters/chapterService';
import { getCharactersByStory } from '../characters/characterService';
import { getWorldsByStory } from '../worlds/worldService';
import { getIdeasByStory } from '../ideas/ideaService';
import { getLocations } from '../locations/locationService';
import { getGlossaryEntries } from '../glossary/glossaryService';
import { getEvents } from '../timeline/timelineService';
import { getRelationshipsByStory, getRelationshipTypes } from '../characters/characterService';

function safeName(name: string) {
  return name.replace(/[/\\?%*:|"<>]/g, '-').slice(0, 80);
}

async function writeAndShare(filename: string, content: string, mime: string) {
  const path = `${FileSystem.cacheDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(path, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(path, { mimeType: mime, dialogTitle: filename });
  }
  return path;
}

/** Xuất toàn bộ truyện ra Markdown */
export async function exportStoryMarkdown(storyId: string) {
  const story = await getStoryById(storyId);
  if (!story) throw new Error('Không tìm thấy truyện');
  const chapters = await getChaptersByStory(storyId);

  let md = `# ${story.title}\n\n`;
  if (story.description) md += `> ${story.description}\n\n`;
  md += `*Thể loại: ${story.genre || '—'} · Trạng thái: ${story.status}*\n\n---\n\n`;

  for (const ch of chapters) {
    md += `## Chương ${ch.chapter_number}: ${ch.title}\n\n${ch.content || ''}\n\n---\n\n`;
  }

  return writeAndShare(`${safeName(story.title)}.md`, md, 'text/markdown');
}

/** Xuất toàn bộ ra TXT */
export async function exportStoryTxt(storyId: string) {
  const story = await getStoryById(storyId);
  if (!story) throw new Error('Không tìm thấy truyện');
  const chapters = await getChaptersByStory(storyId);

  let txt = `${story.title}\n${'='.repeat(story.title.length)}\n\n`;
  if (story.description) txt += `${story.description}\n\n`;

  for (const ch of chapters) {
    txt += `Chương ${ch.chapter_number}: ${ch.title}\n\n${ch.content || ''}\n\n\n`;
  }

  return writeAndShare(`${safeName(story.title)}.txt`, txt, 'text/plain');
}

/** Xuất JSON backup đầy đủ */
export async function exportStoryJson(storyId: string) {
  const story = await getStoryById(storyId);
  if (!story) throw new Error('Không tìm thấy truyện');

  const [chapters, characters, worlds, ideas, locations, glossary, events, relationships, relTypes] =
    await Promise.all([
      getChaptersByStory(storyId),
      getCharactersByStory(storyId),
      getWorldsByStory(storyId),
      getIdeasByStory(storyId),
      getLocations(storyId),
      getGlossaryEntries(storyId),
      getEvents(storyId),
      getRelationshipsByStory(storyId),
      getRelationshipTypes(storyId),
    ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    schemaVersion: 4,
    story,
    chapters,
    characters,
    worlds,
    ideas,
    locations,
    glossary,
    events,
    relationships,
    relationshipTypes: relTypes,
  };

  return writeAndShare(
    `${safeName(story.title)}_backup.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  );
}

/** Xuất một chương */
export async function exportChapter(
  storyId: string,
  chapterId: string,
  format: 'md' | 'txt'
) {
  const story = await getStoryById(storyId);
  const chapters = await getChaptersByStory(storyId);
  const ch = chapters.find((c) => c.id === chapterId);
  if (!story || !ch) throw new Error('Không tìm thấy chương');

  if (format === 'md') {
    const md = `# ${story.title}\n\n## Chương ${ch.chapter_number}: ${ch.title}\n\n${ch.content || ''}\n`;
    return writeAndShare(
      `${safeName(story.title)}_ch${ch.chapter_number}.md`,
      md,
      'text/markdown'
    );
  }

  const txt = `${story.title} - Chương ${ch.chapter_number}: ${ch.title}\n\n${ch.content || ''}\n`;
  return writeAndShare(
    `${safeName(story.title)}_ch${ch.chapter_number}.txt`,
    txt,
    'text/plain'
  );
}

/** Xuất hồ sơ nhân vật */
export async function exportCharacters(storyId: string) {
  const story = await getStoryById(storyId);
  const characters = await getCharactersByStory(storyId);
  if (!story) throw new Error('Không tìm thấy truyện');

  let md = `# Hồ sơ nhân vật – ${story.title}\n\n`;
  for (const c of characters) {
    md += `## ${c.name}\n`;
    if (c.role) md += `- Vai trò: ${c.role}\n`;
    if (c.gender) md += `- Giới tính: ${c.gender}\n`;
    if (c.age_text) md += `- Tuổi: ${c.age_text}\n`;
    if (c.appearance) md += `- Ngoại hình: ${c.appearance}\n`;
    if (c.personality) md += `- Tính cách: ${c.personality}\n`;
    if (c.motivation) md += `- Động cơ: ${c.motivation}\n`;
    if (c.bio) md += `\n${c.bio}\n`;
    md += `\n---\n\n`;
  }

  return writeAndShare(
    `${safeName(story.title)}_characters.md`,
    md,
    'text/markdown'
  );
}