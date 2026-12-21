import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Character } from '../../shared/types/character';
import { Chapter, updateChapterContent, getBookSettings, BookSettings } from './chapterService';
import { useCharacterAutocomplete } from './useCharacterAutocomplete';

interface Props {
  chapter: Chapter;
  characters: Character[];
  onClose: () => void;
  onSaved?: () => void;
  onOpenCompanion?: (excerpt?: string) => void;
}

export default function ChapterEditor({
  chapter,
  characters,
  onClose,
  onSaved,
  onOpenCompanion,
}: Props) {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState(chapter.title);
  const [content, setContent] = useState(chapter.content);
  const [cursorPos, setCursorPos] = useState(chapter.content.length);
  const [selection, setSelection] = useState({
    start: chapter.content.length,
    end: chapter.content.length,
  });
  const [settings, setSettings] = useState<BookSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [fontSize, setFontSize] = useState(17);
  const [autocompleteOverride, setAutocompleteOverride] = useState<boolean | null>(null);
  const [focusMode, setFocusMode] = useState(false);

  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cursorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (cursorTimer.current) clearTimeout(cursorTimer.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    getBookSettings(chapter.story_id).then((s) => {
      if (!active) return;
      setSettings(s);
      if (s?.editor_font_size) setFontSize(s.editor_font_size);
    });
    return () => {
      active = false;
    };
  }, [chapter.story_id]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e.endCoordinates?.height ?? 0;
      setKeyboardHeight(h > 80 ? h : 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const autocompleteEnabled =
    autocompleteOverride !== null
      ? autocompleteOverride
      : settings?.character_autocomplete_enabled === 1;
  const autoIndent = settings?.auto_indent === 1;
  const paragraphSpacing = Math.max(1, settings?.paragraph_spacing ?? 1);

  const { suggestions, replaceStart, replaceEnd } = useCharacterAutocomplete(
    content,
    cursorPos,
    characters,
    autocompleteEnabled
  );

  const debouncedSave = useCallback(
    (newContent: string, newTitle: string) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(async () => {
        if (!isMountedRef.current) return;
        setSaving(true);
        try {
          await updateChapterContent(chapter.id, newContent, newTitle);
          if (!isMountedRef.current) return;
          setLastSaved(new Date());
          onSaved?.();
        } catch (e) {
          console.warn('Autosave failed', e);
        } finally {
          if (isMountedRef.current) setSaving(false);
        }
      }, 1200);
    },
    [chapter.id, onSaved]
  );

  const setCursorLater = (pos: number) => {
    if (cursorTimer.current) clearTimeout(cursorTimer.current);
    cursorTimer.current = setTimeout(() => {
      inputRef.current?.setNativeProps({ selection: { start: pos, end: pos } });
      setCursorPos(pos);
      setSelection({ start: pos, end: pos });
    }, 10);
  };

  const handleContentChange = (text: string) => {
    if (autoIndent && text.length > content.length) {
      const added = text.slice(content.length);
      if (added === '\n') {
        const indent = '  ';
        const spacing = '\n'.repeat(paragraphSpacing);
        const newText = text + spacing + indent;
        setContent(newText);
        debouncedSave(newText, title);
        setCursorLater(newText.length);
        return;
      }
    }

    setContent(text);
    debouncedSave(text, title);
  };

  const handleTitleChange = (text: string) => {
    setTitle(text);
    debouncedSave(content, text);
  };

  const insertAtSelection = (snippet: string, cursorOffset = snippet.length) => {
    const start = Math.min(selection.start, selection.end);
    const end = Math.max(selection.start, selection.end);
    const newContent = content.slice(0, start) + snippet + content.slice(end);
    setContent(newContent);
    debouncedSave(newContent, title);
    setCursorLater(start + cursorOffset);
  };

  const insertSuggestion = (name: string) => {
    const before = content.slice(0, replaceStart);
    const after = content.slice(replaceEnd);
    const newContent = before + name + after;
    setContent(newContent);
    debouncedSave(newContent, title);
    setCursorLater(replaceStart + name.length);
  };

  const handleManualSave = async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaving(true);
    try {
      await updateChapterContent(chapter.id, content, title);
      if (!isMountedRef.current) return;
      setLastSaved(new Date());
      onSaved?.();
      Alert.alert('Đã lưu', 'Nội dung chương đã được lưu.');
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể lưu');
    } finally {
      if (isMountedRef.current) setSaving(false);
    }
  };

  const handleClose = async () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      try {
        await updateChapterContent(chapter.id, content, title);
        onSaved?.();
      } catch (e) {
        console.warn('Flush save on close failed', e);
      }
    }
    onClose();
  };

  const handleOpenAssistant = () => {
    if (!onOpenCompanion) return;
    const hasSelection = selection.end > selection.start;
    const excerpt = hasSelection
      ? content.slice(selection.start, selection.end)
      : content.slice(Math.max(0, content.length - 600));
    onOpenCompanion(excerpt.trim() || undefined);
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 250));
  const isKeyboardOpen = keyboardHeight > 0;
  const androidKbOffset = Platform.OS === 'android' ? keyboardHeight : 0;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top + 4 }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 8 : 0}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={handleClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.back}>← Bản thảo</Text>
        </TouchableOpacity>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[styles.iconChip, focusMode && styles.iconChipActive]}
            onPress={() => setFocusMode((v) => !v)}
          >
            <Text style={[styles.iconChipText, focusMode && styles.iconChipTextActive]}>
              {focusMode ? 'Hiện meta' : 'Tập trung'}
            </Text>
          </TouchableOpacity>
          {onOpenCompanion && (
            <TouchableOpacity style={styles.askBtn} onPress={handleOpenAssistant}>
              <Text style={styles.askBtnText}>Trợ lý</Text>
            </TouchableOpacity>
          )}
          {saving ? (
            <ActivityIndicator size="small" color="#60a5fa" />
          ) : lastSaved ? (
            <Text style={styles.savedText}>Đã lưu</Text>
          ) : null}
          <TouchableOpacity
            onPress={handleManualSave}
            style={[styles.saveBtn, saving && { opacity: 0.7 }]}
            disabled={saving}
          >
            <Text style={styles.saveBtnText}>Lưu</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.docSurface, { marginBottom: androidKbOffset }]}>
        {!focusMode && (
          <View style={styles.docHeader}>
            <TextInput
              style={styles.titleInput}
              value={title}
              onChangeText={handleTitleChange}
              placeholder="Tiêu đề chương"
              placeholderTextColor="#64748b"
            />
            <View style={styles.metaRow}>
              <Text style={styles.meta}>
                Ch. {chapter.chapter_number} • {wordCount.toLocaleString()} chữ • ~{readingMinutes} phút đọc
              </Text>
              {isKeyboardOpen && (
                <TouchableOpacity onPress={() => Keyboard.dismiss()}>
                  <Text style={styles.hideKbText}>Ẩn phím</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        <TextInput
          ref={inputRef}
          style={[
            styles.editor,
            {
              fontSize,
              lineHeight: Math.round(fontSize * 1.78),
              paddingBottom: isKeyboardOpen ? 24 : Math.max(insets.bottom, 20) + 32,
            },
          ]}
          value={content}
          onChangeText={handleContentChange}
          onSelectionChange={(e) => {
            const sel = e.nativeEvent.selection;
            setSelection(sel);
            setCursorPos(sel.start);
          }}
          placeholder="Bắt đầu viết chương mới..."
          placeholderTextColor="#475569"
          multiline
          textAlignVertical="top"
          scrollEnabled
          autoCorrect={false}
        />

        {suggestions.length > 0 && (
          <View style={styles.suggestBar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {suggestions.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  style={styles.suggestItem}
                  onPress={() => insertSuggestion(c.name)}
                >
                  <Text style={styles.suggestText}>{c.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        <View
          style={[
            styles.toolbar,
            { paddingBottom: isKeyboardOpen ? 6 : Math.max(insets.bottom, 10) },
          ]}
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <TouchableOpacity style={styles.toolChip} onPress={() => insertAtSelection('“”', 1)}>
              <Text style={styles.toolText}>“ ”</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.toolChip} onPress={() => insertAtSelection('— ')}>
              <Text style={styles.toolText}>—</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.toolChip} onPress={() => insertAtSelection('…')}>
              <Text style={styles.toolText}>…</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.toolChip} onPress={() => insertAtSelection('  ')}>
              <Text style={styles.toolText}>Thụt</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.toolChip}
              onPress={() => setFontSize((f) => Math.max(14, f - 1))}
            >
              <Text style={styles.toolText}>A-</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.toolChip}
              onPress={() => setFontSize((f) => Math.min(24, f + 1))}
            >
              <Text style={styles.toolText}>A+</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toolChip, autocompleteEnabled && styles.toolChipActive]}
              onPress={() => setAutocompleteOverride(!autocompleteEnabled)}
            >
              <Text style={[styles.toolText, autocompleteEnabled && styles.toolTextActive]}>
                NV: {autocompleteEnabled ? 'Bật' : 'Tắt'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b1120' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    backgroundColor: '#0f172a',
  },
  back: { color: '#60a5fa', fontSize: 14, fontWeight: '700' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconChip: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  iconChipActive: { backgroundColor: '#1e3a8a', borderColor: '#60a5fa' },
  iconChipText: { color: '#cbd5e1', fontSize: 11, fontWeight: '600' },
  iconChipTextActive: { color: '#dbeafe' },
  askBtn: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#3b82f6',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  askBtnText: { color: '#93c5fd', fontSize: 11, fontWeight: '700' },
  savedText: { color: '#64748b', fontSize: 11 },
  saveBtn: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 8,
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  docSurface: { flex: 1, backgroundColor: '#0f172a' },
  docHeader: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  titleInput: {
    fontSize: 21,
    fontWeight: '800',
    color: '#f8fafc',
    paddingVertical: 2,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  meta: { color: '#64748b', fontSize: 12 },
  hideKbText: { color: '#93c5fd', fontSize: 12, fontWeight: '600' },
  editor: {
    flex: 1,
    color: '#e2e8f0',
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  suggestBar: {
    backgroundColor: '#1e293b',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  suggestItem: {
    backgroundColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    marginRight: 8,
  },
  suggestText: { color: '#f1f5f9', fontSize: 13, fontWeight: '600' },
  toolbar: {
    backgroundColor: '#111827',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    paddingTop: 7,
    paddingHorizontal: 10,
  },
  toolChip: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 8,
  },
  toolChipActive: {
    backgroundColor: '#1d4ed8',
    borderColor: '#60a5fa',
  },
  toolText: { color: '#cbd5e1', fontSize: 12, fontWeight: '600' },
  toolTextActive: { color: '#fff' },
});