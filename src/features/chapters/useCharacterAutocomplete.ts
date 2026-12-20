import { useMemo } from 'react';
import { Character } from '../../shared/types/character';
import { parseAliases } from '../characters/characterService';

/**
 * Lấy từ/cụm từ ngay trước con trỏ để gợi ý tên nhân vật.
 * Hỗ trợ khớp không phân biệt dấu và tiền tố.
 */
export function useCharacterAutocomplete(
  text: string,
  cursorPosition: number,
  characters: Character[],
  enabled: boolean
) {
  return useMemo(() => {
    if (!enabled || characters.length === 0) {
      return { suggestions: [] as Character[], replaceStart: 0, replaceEnd: 0 };
    }

    // Lấy đoạn text từ đầu đến con trỏ
    const beforeCursor = text.slice(0, cursorPosition);

    // Tìm từ cuối cùng (cho phép khoảng trắng trong tên)
    // Lấy tối đa 4 từ cuối
    const words = beforeCursor.split(/(\s+)/);
    let candidate = '';
    let startOffset = beforeCursor.length;

    // Xây dựng candidate từ cuối lên (tối đa ~30 ký tự)
    for (let i = words.length - 1; i >= 0; i--) {
      const part = words[i];
      if (candidate.length + part.length > 30) break;
      candidate = part + candidate;
      startOffset -= part.length;
      // Dừng nếu gặp dấu câu kết thúc câu
      if (/[.!?。！？\n]/.test(part)) {
        candidate = candidate.replace(/^[.!?。！？\n\s]+/, '');
        break;
      }
    }

    candidate = candidate.trim();
    if (candidate.length < 1) {
      return { suggestions: [], replaceStart: 0, replaceEnd: 0 };
    }

    const lowerCandidate = removeDiacritics(candidate.toLowerCase());

    const matched = characters
      .filter((c) => {
        const name = removeDiacritics(c.name.toLowerCase());
        if (name.includes(lowerCandidate) || name.startsWith(lowerCandidate)) return true;
        const aliases = parseAliases(c.aliases_json);
        return aliases.some((a) => {
          const al = removeDiacritics(a.toLowerCase());
          return al.includes(lowerCandidate) || al.startsWith(lowerCandidate);
        });
      })
      .slice(0, 6);

    return {
      suggestions: matched,
      replaceStart: cursorPosition - candidate.length,
      replaceEnd: cursorPosition,
    };
  }, [text, cursorPosition, characters, enabled]);
}

/** Loại bỏ dấu tiếng Việt để so khớp không phân biệt dấu */
function removeDiacritics(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}