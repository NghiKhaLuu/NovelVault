import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface KeyboardSafeFormProps extends ScrollViewProps {
  extraBottomSpace?: number;
  autoScrollOnShow?: boolean;
  /** Đặt false nếu container/modal cha đã tự xử lý chiều cao bàn phím */
  manageKeyboardInset?: boolean;
  /** Đặt false nếu Android window đã tự resize (vd: adjustResize / edge-to-edge) */
  addAndroidKeyboardPadding?: boolean;
  /** Bật nếu cha chưa cộng safe-area bottom cho form */
  includeSafeAreaBottom?: boolean;
}

export function KeyboardSafeForm({
  children,
  extraBottomSpace = 20,
  autoScrollOnShow = false,
  manageKeyboardInset = true,
  addAndroidKeyboardPadding = true,
  includeSafeAreaBottom = false,
  contentContainerStyle,
  onFocus,
  ...rest
}: KeyboardSafeFormProps) {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!manageKeyboardInset) return;

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const height = e.endCoordinates?.height ?? 0;
      if (height <= 80) return;

      setKeyboardHeight(height);
      if (autoScrollOnShow) {
        requestAnimationFrame(() => {
          scrollRef.current?.scrollToEnd({ animated: true });
        });
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [autoScrollOnShow, manageKeyboardInset]);

  const handleFocus = (e: Parameters<NonNullable<ScrollViewProps['onFocus']>>[0]) => {
    onFocus?.(e);
    if (manageKeyboardInset && keyboardHeight > 0) {
      requestAnimationFrame(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      });
    }
  };

  const shouldAddKeyboardInset =
    manageKeyboardInset && (Platform.OS === 'ios' || addAndroidKeyboardPadding);

  const safeBottom = includeSafeAreaBottom ? Math.max(insets.bottom, 12) : 0;
  const bottomPadding =
    safeBottom +
    (shouldAddKeyboardInset ? keyboardHeight : 0) +
    extraBottomSpace;

  return (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      showsVerticalScrollIndicator={false}
      onFocus={handleFocus}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: bottomPadding },
        contentContainerStyle,
      ]}
      {...rest}
    >
      <View style={styles.inner}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
  },
  inner: {
    flexGrow: 1,
  },
});