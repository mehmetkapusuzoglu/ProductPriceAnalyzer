import React from 'react';
import { View } from 'react-native';

interface IconProps {
  color: string;
  size?: number;
}

/** Minimal vector-like tab icons without extra native icon fonts. */
export function TrackIcon({ color, size = 22 }: IconProps): React.JSX.Element {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.72,
          height: s * 0.72,
          borderRadius: 4,
          borderWidth: 2,
          borderColor: color,
          paddingHorizontal: 3,
          paddingVertical: 4,
          justifyContent: 'space-between',
        }}
      >
        <View style={{ height: 2, backgroundColor: color, borderRadius: 1, width: '100%' }} />
        <View style={{ height: 2, backgroundColor: color, borderRadius: 1, width: '70%' }} />
        <View style={{ height: 2, backgroundColor: color, borderRadius: 1, width: '85%' }} />
      </View>
    </View>
  );
}

export function DealsIcon({ color, size = 22 }: IconProps): React.JSX.Element {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.55,
          height: s * 0.72,
          borderWidth: 2,
          borderColor: color,
          borderRadius: 4,
          transform: [{ rotate: '-18deg' }],
          alignItems: 'flex-start',
          paddingTop: 5,
          paddingLeft: 5,
        }}
      >
        <View
          style={{
            width: 5,
            height: 5,
            borderRadius: 2.5,
            backgroundColor: color,
          }}
        />
      </View>
    </View>
  );
}

export function SettingsIcon({ color, size = 22 }: IconProps): React.JSX.Element {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.7,
          height: s * 0.7,
          borderRadius: s * 0.18,
          borderWidth: 2.5,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: s * 0.28,
            height: s * 0.28,
            borderRadius: s * 0.14,
            borderWidth: 2.5,
            borderColor: color,
          }}
        />
      </View>
    </View>
  );
}
