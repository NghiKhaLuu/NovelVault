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
} from 'react-native';
import { Character } from '../../shared/types/character';
import { Chapter, updateChapterContent, getBookSettings, BookSettings } from './chapterService';
import { useCharacterAutocomplete } from './useCharacterAutocomplete';

interface Props {
    chapter: Chapter;
    characters: Character[];
    onClose: () => void;
    onSaved?: () => void;
}

export default function ChapterEditor({
    chapter,
    characters,
    onClose,
    onSaved,
}: Props) {
    const [title, setTitle] = useState(chapter.title);
    const [content, setContent] = useState(chapter.content);
    const [cursorPos, setCursorPos] = useState(0);
    const [settings, setSettings] = useState<BookSettings | null>(null);
    const [saving, setSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);
    const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
    const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [companionOpen, setCompanionOpen] = useState(false);

    const [selection, setSelection] = useState<{ start: number; end: number }>({
        start: 0,
        end: 0,
    });

    useEffect(() => {
        getBookSettings(chapter.story_id).then(setSettings);
    }, [chapter.story_id]);

    const autocompleteEnabled = settings?.character_autocomplete_enabled === 1;
    const autoIndent = settings?.auto_indent === 1;
    const paragraphSpacing = settings?.paragraph_spacing ?? 1;
    const fontSize = settings?.editor_font_size ?? 16;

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
                setSaving(true);
                try {
                    await updateChapterContent(chapter.id, newContent, newTitle);
                    setLastSaved(new Date());
                    onSaved?.();
                } catch (e) {
                    console.warn('Autosave failed', e);
                } finally {
                    setSaving(false);
                }
            }, 1200);
        },
        [chapter.id, onSaved]
    );

    const handleContentChange = (text: string) => {
        // Auto-indent khi xuống dòng
        if (autoIndent && text.length > content.length) {
            const added = text.slice(content.length);
            if (added === '\n') {
                const indent = '　　'; // 2 full-width spaces (thụt đầu dòng kiểu tiểu thuyết)
                const spacing = '\n'.repeat(paragraphSpacing);
                const newText = text + spacing + indent;
                setContent(newText);
                debouncedSave(newText, title);
                // Đặt lại con trỏ
                setTimeout(() => {
                    const pos = newText.length;
                    inputRef.current?.setNativeProps({ selection: { start: pos, end: pos } });
                    setCursorPos(pos);
                }, 10);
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

    const insertSuggestion = (name: string) => {
        const before = content.slice(0, replaceStart);
        const after = content.slice(replaceEnd);
        const newContent = before + name + after;
        setContent(newContent);
        debouncedSave(newContent, title);
        const newPos = replaceStart + name.length;
        setTimeout(() => {
            inputRef.current?.setNativeProps({ selection: { start: newPos, end: newPos } });
            setCursorPos(newPos);
        }, 10);
    };

    const handleManualSave = async () => {
        setSaving(true);
        try {
            await updateChapterContent(chapter.id, content, title);
            setLastSaved(new Date());
            onSaved?.();
            Alert.alert('Đã lưu', 'Nội dung chương đã được lưu.');
        } catch (e: any) {
            Alert.alert('Lỗi', e.message || 'Không thể lưu');
        } finally {
            setSaving(false);
        }
    };

    const wordCount = content.trim().split(/\s+/).filter(Boolean).length;

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={0}
        >
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => setCompanionOpen(true)}>
                    <Text style={{ color: '#60a5fa', fontWeight: '600', marginRight: 12 }}>Trợ lý</Text>
                </TouchableOpacity>
                <View style={styles.headerRight}>
                    {saving ? (
                        <ActivityIndicator size="small" color="#60a5fa" />
                    ) : lastSaved ? (
                        <Text style={styles.savedText}>Đã lưu</Text>
                    ) : null}
                    <TouchableOpacity onPress={handleManualSave} style={styles.saveBtn}>
                        <Text style={styles.saveBtnText}>Lưu</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Title */}
            <TextInput
                style={styles.titleInput}
                value={title}
                onChangeText={handleTitleChange}
                placeholder="Tiêu đề chương"
                placeholderTextColor="#64748b"
            />

            {/* Meta */}
            <Text style={styles.meta}>
                Chương {chapter.chapter_number} • {wordCount.toLocaleString()} chữ
            </Text>

            {/* Editor */}
            <TextInput
                ref={inputRef}
                style={[styles.editor, { fontSize }]}
                value={content}
                onChangeText={handleContentChange}
                onSelectionChange={(e) => setCursorPos(e.nativeEvent.selection.start)}
                placeholder="Bắt đầu viết..."
                placeholderTextColor="#475569"
                multiline
                textAlignVertical="top"
                scrollEnabled
                autoCorrect={false}
            />

            {/* Character Autocomplete bar */}
            {suggestions.length > 0 && (
                <View style={styles.suggestBar}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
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
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0f172a' },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 8,
    },
    back: { color: '#60a5fa', fontSize: 15, fontWeight: '600' },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    savedText: { color: '#64748b', fontSize: 12 },
    saveBtn: {
        backgroundColor: '#3b82f6',
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 8,
    },
    saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
    titleInput: {
        fontSize: 20,
        fontWeight: '700',
        color: '#f8fafc',
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    meta: {
        color: '#64748b',
        fontSize: 12,
        paddingHorizontal: 16,
        marginBottom: 8,
    },
    editor: {
        flex: 1,
        color: '#e2e8f0',
        paddingHorizontal: 16,
        paddingTop: 8,
        lineHeight: 28,
    },
    suggestBar: {
        backgroundColor: '#1e293b',
        borderTopWidth: 1,
        borderTopColor: '#334155',
        paddingVertical: 8,
        paddingHorizontal: 8,
    },
    suggestItem: {
        backgroundColor: '#334155',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 16,
        marginRight: 8,
    },
    suggestText: { color: '#f1f5f9', fontSize: 14, fontWeight: '600' },
});