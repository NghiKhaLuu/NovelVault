import React, { useRef, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Dimensions,
    TouchableOpacity,
    TextInput,
    Modal,
    ScrollView,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
} from 'react-native-reanimated';
import ViewShot from 'react-native-view-shot';
import * as ImagePicker from 'expo-image-picker';
import { CoverConfig } from '../../shared/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const COVER_WIDTH = Math.min(SCREEN_WIDTH - 48, 320);
const COVER_HEIGHT = COVER_WIDTH * 1.5; // tỷ lệ 2:3

const TITLE_COLORS = [
    '#ffffff', '#f8fafc', '#fef3c7', '#fecaca', '#bbf7d0',
    '#a5f3fc', '#ddd6fe', '#fbcfe8', '#000000', '#1e293b',
];

interface CoverEditorProps {
    initialUri?: string | null;
    initialConfig?: CoverConfig;
    title: string;
    authorName: string;
    onSave: (uri: string | null, config: CoverConfig) => void;
    onCancel: () => void;
}

export default function CoverEditor({
    initialUri,
    initialConfig,
    title,
    authorName,
    onSave,
    onCancel,
}: CoverEditorProps) {
    useRef<React.ComponentRef<typeof ViewShot>>(null)

    const config = initialConfig ?? {
        titleX: 0.5,
        titleY: 0.35,
        titleScale: 1,
        titleColor: '#ffffff',
        authorX: 0.5,
        authorY: 0.55,
        authorScale: 0.85,
        authorColor: '#e2e8f0',
        imageScale: 1,
        imageOffsetX: 0,
        imageOffsetY: 0,
    };

    const [imageUri, setImageUri] = useState<string | null>(initialUri ?? null);
    const [bgColor, setBgColor] = useState('#1e293b');
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [editingTitleColor, setEditingTitleColor] = useState(true);

    // Image transform
    const imgScale = useSharedValue(config.imageScale);
    const imgOffsetX = useSharedValue(config.imageOffsetX);
    const imgOffsetY = useSharedValue(config.imageOffsetY);
    const savedImgScale = useSharedValue(config.imageScale);
    const savedImgOffsetX = useSharedValue(config.imageOffsetX);
    const savedImgOffsetY = useSharedValue(config.imageOffsetY);

    // Title position (normalized 0-1)
    const titleX = useSharedValue(config.titleX);
    const titleY = useSharedValue(config.titleY);
    const titleScale = useSharedValue(config.titleScale);
    const [titleColor, setTitleColor] = useState(config.titleColor);

    // Author position
    const authorX = useSharedValue(config.authorX);
    const authorY = useSharedValue(config.authorY);
    const authorScale = useSharedValue(config.authorScale);
    const [authorColor, setAuthorColor] = useState(config.authorColor);

    const viewShotRef = useRef<React.ComponentRef<typeof ViewShot>>(null);

    // Image pan + pinch
    const imgPan = Gesture.Pan()
        .onUpdate((e) => {
            imgOffsetX.value = savedImgOffsetX.value + e.translationX;
            imgOffsetY.value = savedImgOffsetY.value + e.translationY;
        })
        .onEnd(() => {
            savedImgOffsetX.value = imgOffsetX.value;
            savedImgOffsetY.value = imgOffsetY.value;
        });

    const imgPinch = Gesture.Pinch()
        .onUpdate((e) => {
            imgScale.value = Math.max(0.5, Math.min(3, savedImgScale.value * e.scale));
        })
        .onEnd(() => {
            savedImgScale.value = imgScale.value;
        });

    const imgGesture = Gesture.Simultaneous(imgPan, imgPinch);

    // Title drag
    const savedTitleX = useSharedValue(config.titleX);
    const savedTitleY = useSharedValue(config.titleY);

    const titlePan = Gesture.Pan()
        .onUpdate((e) => {
            titleX.value = Math.max(0.1, Math.min(0.9, savedTitleX.value + e.translationX / COVER_WIDTH));
            titleY.value = Math.max(0.1, Math.min(0.9, savedTitleY.value + e.translationY / COVER_HEIGHT));
        })
        .onEnd(() => {
            savedTitleX.value = titleX.value;
            savedTitleY.value = titleY.value;
        });

    // Author drag
     const savedAuthorX = useSharedValue(config.authorX);
    const savedAuthorY = useSharedValue(config.authorY);
    const authorPan = Gesture.Pan()
        .onUpdate((e) => {
            authorX.value = Math.max(0.1, Math.min(0.9, savedAuthorX.value + e.translationX / COVER_WIDTH));
            authorY.value = Math.max(0.1, Math.min(0.9, savedAuthorY.value + e.translationY / COVER_HEIGHT));
        })
        .onEnd(() => {
            savedAuthorX.value = authorX.value;
            savedAuthorY.value = authorY.value;
        });

    const imgStyle = useAnimatedStyle(() => ({
        transform: [
            { translateX: imgOffsetX.value },
            { translateY: imgOffsetY.value },
            { scale: imgScale.value },
        ],
    }));

    const titleStyle = useAnimatedStyle(() => ({
        left: titleX.value * COVER_WIDTH,
        top: titleY.value * COVER_HEIGHT,
        transform: [
            { translateX: -COVER_WIDTH * 0.4 },
            { scale: titleScale.value },
        ],
    }));

    const authorStyle = useAnimatedStyle(() => ({
        left: authorX.value * COVER_WIDTH,
        top: authorY.value * COVER_HEIGHT,
        transform: [
            { translateX: -COVER_WIDTH * 0.35 },
            { scale: authorScale.value },
        ],
    }));

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.9,
        });
        if (!result.canceled && result.assets[0]) {
            setImageUri(result.assets[0].uri);
            // reset transform
            imgScale.value = withTiming(1);
            imgOffsetX.value = withTiming(0);
            imgOffsetY.value = withTiming(0);
            savedImgScale.value = 1;
            savedImgOffsetX.value = 0;
            savedImgOffsetY.value = 0;
        }
    };

    const handleSave = async () => {
        const finalConfig: CoverConfig = {
            titleX: titleX.value,
            titleY: titleY.value,
            titleScale: titleScale.value,
            titleColor,
            authorX: authorX.value,
            authorY: authorY.value,
            authorScale: authorScale.value,
            authorColor,
            imageScale: imgScale.value,
            imageOffsetX: imgOffsetX.value,
            imageOffsetY: imgOffsetY.value,
        };

        let capturedUri: string | null = imageUri;

        if (viewShotRef.current?.capture) {
            try {
                capturedUri = await viewShotRef.current.capture();
            } catch (e) {
                console.warn('ViewShot capture failed', e);
            }
        }

        onSave(capturedUri, finalConfig);
    };

    return (
        <View style={styles.container}>
            <Text style={styles.header}>Chỉnh sửa ảnh bìa</Text>
            <Text style={styles.hint}>Kéo ảnh để di chuyển • Chụm để phóng to/thu nhỏ{'\n'}Kéo chữ để đặt vị trí tiêu đề & tên tác giả</Text>

            <ViewShot
                ref={viewShotRef}
                options={{ format: 'jpg', quality: 0.92 }}
                style={[styles.cover, { width: COVER_WIDTH, height: COVER_HEIGHT, backgroundColor: bgColor }]}
            >
                {imageUri ? (
                    <GestureDetector gesture={imgGesture}>
                        <Animated.Image
                            source={{ uri: imageUri }}
                            style={[styles.coverImage, imgStyle]}
                            resizeMode="cover"
                        />
                    </GestureDetector>
                ) : (
                    <View style={[styles.placeholder, { backgroundColor: bgColor }]} />
                )}

                {/* Title */}
                <GestureDetector gesture={titlePan}>
                    <Animated.View style={[styles.textBox, titleStyle]}>
                        <Text
                            style={[styles.coverTitle, { color: titleColor, fontSize: 22 * titleScale.value }]}
                            numberOfLines={3}
                        >
                            {title || 'Tiêu đề truyện'}
                        </Text>
                    </Animated.View>
                </GestureDetector>

                {/* Author */}
                <GestureDetector gesture={authorPan}>
                    <Animated.View style={[styles.textBox, authorStyle]}>
                        <Text
                            style={[styles.coverAuthor, { color: authorColor, fontSize: 14 * authorScale.value }]}
                            numberOfLines={1}
                        >
                            {authorName || 'Tên tác giả'}
                        </Text>
                    </Animated.View>
                </GestureDetector>
            </ViewShot>

            {/* Controls */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.controls}>
                <TouchableOpacity style={styles.ctrlBtn} onPress={pickImage}>
                    <Text style={styles.ctrlText}>Chọn ảnh</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.ctrlBtn}
                    onPress={() => {
                        setImageUri(null);
                        setBgColor('#1e293b');
                    }}
                >
                    <Text style={styles.ctrlText}>Nền màu</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.ctrlBtn}
                    onPress={() => {
                        setEditingTitleColor(true);
                        setShowColorPicker(true);
                    }}
                >
                    <Text style={styles.ctrlText}>Màu tiêu đề</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.ctrlBtn}
                    onPress={() => {
                        setEditingTitleColor(false);
                        setShowColorPicker(true);
                    }}
                >
                    <Text style={styles.ctrlText}>Màu tác giả</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.ctrlBtn}
                    onPress={() => {
                        titleScale.value = withTiming(Math.min(1.6, titleScale.value + 0.1));
                    }}
                >
                    <Text style={styles.ctrlText}>Chữ +</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.ctrlBtn}
                    onPress={() => {
                        titleScale.value = withTiming(Math.max(0.6, titleScale.value - 0.1));
                    }}
                >
                    <Text style={styles.ctrlText}>Chữ -</Text>
                </TouchableOpacity>
            </ScrollView>

            <View style={styles.actions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
                    <Text style={styles.cancelText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                    <Text style={styles.saveText}>Lưu ảnh bìa</Text>
                </TouchableOpacity>
            </View>

            {/* Color picker modal */}
            <Modal visible={showColorPicker} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={styles.colorModal}>
                        <Text style={styles.modalTitle}>
                            {editingTitleColor ? 'Màu tiêu đề' : 'Màu tên tác giả'}
                        </Text>
                        <View style={styles.colorRow}>
                            {TITLE_COLORS.map((c) => (
                                <TouchableOpacity
                                    key={c}
                                    style={[styles.colorDot, { backgroundColor: c }]}
                                    onPress={() => {
                                        if (editingTitleColor) setTitleColor(c);
                                        else setAuthorColor(c);
                                        setShowColorPicker(false);
                                    }}
                                />
                            ))}
                        </View>
                        <TouchableOpacity onPress={() => setShowColorPicker(false)}>
                            <Text style={styles.modalClose}>Đóng</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0f172a',
        paddingTop: 16,
        alignItems: 'center',
    },
    header: {
        fontSize: 20,
        fontWeight: '700',
        color: '#f8fafc',
        marginBottom: 6,
    },
    hint: {
        fontSize: 12,
        color: '#94a3b8',
        textAlign: 'center',
        marginBottom: 16,
        lineHeight: 18,
    },
    cover: {
        borderRadius: 8,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#334155',
    },
    coverImage: {
        width: COVER_WIDTH * 1.4,
        height: COVER_HEIGHT * 1.4,
        position: 'absolute',
        top: -COVER_HEIGHT * 0.2,
        left: -COVER_WIDTH * 0.2,
    },
    placeholder: {
        ...StyleSheet.absoluteFill,
    },
    textBox: {
        position: 'absolute',
        width: COVER_WIDTH * 0.8,
        alignItems: 'center',
    },
    coverTitle: {
        fontWeight: '800',
        textAlign: 'center',
        textShadowColor: 'rgba(0,0,0,0.75)',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 4,
    },
    coverAuthor: {
        fontWeight: '600',
        textAlign: 'center',
        textShadowColor: 'rgba(0,0,0,0.6)',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 3,
    },
    controls: {
        marginTop: 20,
        maxHeight: 48,
        paddingHorizontal: 12,
    },
    ctrlBtn: {
        backgroundColor: '#1e293b',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 8,
        marginRight: 8,
        borderWidth: 1,
        borderColor: '#334155',
    },
    ctrlText: {
        color: '#e2e8f0',
        fontSize: 13,
        fontWeight: '600',
    },
    actions: {
        flexDirection: 'row',
        marginTop: 24,
        gap: 12,
        paddingHorizontal: 24,
        width: '100%',
    },
    cancelBtn: {
        flex: 1,
        backgroundColor: '#334155',
        borderRadius: 12,
        paddingVertical: 14,
        alignItems: 'center',
    },
    cancelText: {
        color: '#e2e8f0',
        fontSize: 15,
        fontWeight: '600',
    },
    saveBtn: {
        flex: 1,
        backgroundColor: '#3b82f6',
        borderRadius: 12,
        paddingVertical: 14,
        alignItems: 'center',
    },
    saveText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    colorModal: {
        backgroundColor: '#1e293b',
        borderRadius: 16,
        padding: 20,
        width: '80%',
        alignItems: 'center',
    },
    modalTitle: {
        color: '#f8fafc',
        fontSize: 16,
        fontWeight: '700',
        marginBottom: 16,
    },
    colorRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 12,
    },
    colorDot: {
        width: 36,
        height: 36,
        borderRadius: 18,
        borderWidth: 2,
        borderColor: '#475569',
    },
    modalClose: {
        color: '#60a5fa',
        marginTop: 16,
        fontSize: 15,
        fontWeight: '600',
    },
});