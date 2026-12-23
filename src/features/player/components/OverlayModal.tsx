import React from 'react';
import { Modal, Pressable } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

/** A modal box over a dimmed background; pressing the background closes it. */
export function OverlayModal({
  visible,
  onClose,
  overlayStyle,
  boxStyle,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  overlayStyle: StyleProp<ViewStyle>;
  boxStyle: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessible={false} style={overlayStyle} onPress={onClose}>
        <Pressable accessible={false} style={boxStyle} onPress={e => e.stopPropagation()}>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
