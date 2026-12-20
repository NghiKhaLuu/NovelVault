import * as Sharing from 'expo-sharing';
import { getCurrentVault } from '../../core/db/vaultManager';
import * as FileSystem from 'expo-file-system/legacy';
import { getChaptersByStory, Chapter } from '../chapters/chapterService';
import { getStoryById } from '../stories/storyService';

/**
 * Xuất toàn bộ chương của một truyện ra file .json hoặc .md
 */
export async function exportStory(
  storyId: string,
  format: 'json' | 'md' | 'txt'
): Promise<void> {
  const story = await getStoryById(storyId);
  const chapters = await getChaptersByStory(storyId);

  if (!story) throw new Error('Không tìm thấy truyện');

  let content = '';
  let filename = '';

  if (format === 'json') {
    content = JSON.stringify(
      {
        title: story.title,
        description: story.description,
        genre: story.genre,
        status: story.status,
        exportedAt: new Date().toISOString(),
        chapters: chapters.map((c) => ({
          number: c.chapter_number,
          title: c.title,
          content: c.content,
          status: c.status,
          wordCount: c.word_count,
        })),
      },
      null,
      2
    );
    filename = `${story.title.replace(/[/\\?%*:|"<>]/g, '-')}.json`;
  } else if (format === 'md') {
    content = `# ${story.title}\n\n`;
    if (story.description) content += `> ${story.description}\n\n`;
    chapters.forEach((c) => {
      content += `## Chương ${c.chapter_number}: ${c.title}\n\n${c.content}\n\n---\n\n`;
    });
    filename = `${story.title.replace(/[/\\?%*:|"<>]/g, '-')}.md`;
  } else {
    content = `${story.title}\n${'='.repeat(story.title.length)}\n\n`;
    chapters.forEach((c) => {
      content += `Chương ${c.chapter_number}: ${c.title}\n\n${c.content}\n\n\n`;
    });
    filename = `${story.title.replace(/[/\\?%*:|"<>]/g, '-')}.txt`;
  }

  const path = `${FileSystem.cacheDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(path, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(path, {
      mimeType:
        format === 'json'
          ? 'application/json'
          : format === 'md'
          ? 'text/markdown'
          : 'text/plain',
      dialogTitle: `Xuất ${story.title}`,
    });
  }
}