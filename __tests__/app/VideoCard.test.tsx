import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import '../../src/app/i18n';
import { VideoCard } from '../../src/app/components/VideoCard';

jest.mock('../../src/core/utils/mediaUrl', () => ({ getThumbnailUrl: () => null }));

const video = { id: 'v1', title: 'First', author: 'Ann', duration: '1:40' };

test('shows the details and opens the video', () => {
  const onPress = jest.fn();
  render(<VideoCard video={video} onPress={onPress} />);
  expect(screen.getByText('No thumb')).toBeTruthy();
  expect(screen.getByText('Ann')).toBeTruthy();
  expect(screen.getByText('1:40')).toBeTruthy();
  fireEvent.press(screen.getByText('First'));
  expect(onPress).toHaveBeenCalledWith('v1');
});

test('can leave the author out, and pressing the action does not open the video', () => {
  const onPress = jest.fn();
  const onAction = jest.fn();
  render(
    <VideoCard
      video={video}
      onPress={onPress}
      showAuthor={false}
      action={<Text onPress={onAction}>Remove</Text>}
    />
  );
  expect(screen.queryByText('Ann')).toBeNull();
  fireEvent.press(screen.getByText('Remove'));
  expect(onAction).toHaveBeenCalledTimes(1);
  expect(onPress).not.toHaveBeenCalled();
});

test('formats a duration that arrives as plain seconds', () => {
  render(<VideoCard video={{ ...video, duration: '754' }} onPress={jest.fn()} />);
  expect(screen.getByText('12:34')).toBeTruthy();
});
