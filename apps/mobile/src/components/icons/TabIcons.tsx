import React from 'react';
import { View } from 'react-native';

interface IconProps {
  color: string;
  size?: number;
}

/** Watchlist — list + pin marker (Takip). */
export function TrackIcon({ color, size = 24 }: IconProps): React.JSX.Element {
  const s = size;
  const stroke = Math.max(1.8, s * 0.085);
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.62,
          height: s * 0.72,
          borderRadius: 5,
          borderWidth: stroke,
          borderColor: color,
          paddingHorizontal: s * 0.1,
          paddingTop: s * 0.14,
          gap: s * 0.1,
        }}
      >
        <View
          style={{
            height: stroke,
            width: '100%',
            borderRadius: stroke,
            backgroundColor: color,
          }}
        />
        <View
          style={{
            height: stroke,
            width: '78%',
            borderRadius: stroke,
            backgroundColor: color,
          }}
        />
        <View
          style={{
            height: stroke,
            width: '90%',
            borderRadius: stroke,
            backgroundColor: color,
          }}
        />
      </View>
      <View
        style={{
          position: 'absolute',
          right: s * 0.02,
          bottom: s * 0.04,
          width: s * 0.34,
          height: s * 0.34,
          borderRadius: s * 0.17,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* check mark */}
        <View
          style={{
            width: s * 0.14,
            height: s * 0.08,
            borderLeftWidth: stroke,
            borderBottomWidth: stroke,
            borderColor: '#fff',
            transform: [{ rotate: '-45deg' }, { translateY: -1 }],
            marginTop: -1,
          }}
        />
      </View>
    </View>
  );
}

/** Deals — price drop: circle + descending arrow. */
export function DealsIcon({ color, size = 24 }: IconProps): React.JSX.Element {
  const s = size;
  const stroke = Math.max(1.8, s * 0.085);
  const shaft = s * 0.38;
  const tip = s * 0.2;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.86,
          height: s * 0.86,
          borderRadius: s * 0.43,
          borderWidth: stroke,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ alignItems: 'center', marginTop: -1 }}>
          <View
            style={{
              width: stroke,
              height: shaft,
              borderRadius: stroke,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              marginTop: -stroke * 0.5,
              width: 0,
              height: 0,
              borderLeftWidth: tip * 0.55,
              borderRightWidth: tip * 0.55,
              borderTopWidth: tip * 0.75,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderTopColor: color,
            }}
          />
        </View>
      </View>
    </View>
  );
}

/** Settings — gear with hub. */
export function SettingsIcon({ color, size = 24 }: IconProps): React.JSX.Element {
  const s = size;
  const outer = s * 0.78;
  const toothW = s * 0.16;
  const toothH = s * 0.22;
  const rim = s * 0.52;
  const hub = s * 0.22;
  const stroke = Math.max(1.8, s * 0.08);

  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 45, 90, 135].map((deg) => (
        <View
          key={deg}
          style={{
            position: 'absolute',
            width: toothW,
            height: outer,
            alignItems: 'center',
            justifyContent: 'space-between',
            transform: [{ rotate: `${deg}deg` }],
          }}
        >
          <View
            style={{
              width: toothW,
              height: toothH,
              borderRadius: 2,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              width: toothW,
              height: toothH,
              borderRadius: 2,
              backgroundColor: color,
            }}
          />
        </View>
      ))}
      <View
        style={{
          width: rim,
          height: rim,
          borderRadius: rim / 2,
          borderWidth: stroke + 0.5,
          borderColor: color,
          backgroundColor: 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: hub,
            height: hub,
            borderRadius: hub / 2,
            borderWidth: stroke,
            borderColor: color,
          }}
        />
      </View>
    </View>
  );
}

/** Funnel / filter — header action. */
export function FilterIcon({ color, size = 22 }: IconProps): React.JSX.Element {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s * 0.78, height: s * 0.72, justifyContent: 'flex-start' }}>
        <View
          style={{
            width: '100%',
            height: 2.5,
            backgroundColor: color,
            borderRadius: 2,
          }}
        />
        <View
          style={{
            alignSelf: 'center',
            width: '72%',
            height: 2.5,
            marginTop: s * 0.14,
            backgroundColor: color,
            borderRadius: 2,
          }}
        />
        <View
          style={{
            alignSelf: 'center',
            width: '42%',
            height: 2.5,
            marginTop: s * 0.14,
            backgroundColor: color,
            borderRadius: 2,
          }}
        />
        <View
          style={{
            alignSelf: 'center',
            width: 2.5,
            flex: 1,
            minHeight: s * 0.28,
            marginTop: 2,
            backgroundColor: color,
            borderRadius: 2,
          }}
        />
      </View>
    </View>
  );
}

/** Plus — add product header action. */
export function AddIcon({ color, size = 22 }: IconProps): React.JSX.Element {
  const s = size;
  const bar = Math.max(2.5, s * 0.12);
  const len = s * 0.55;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.86,
          height: s * 0.86,
          borderRadius: s * 0.43,
          borderWidth: 2,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            position: 'absolute',
            width: len,
            height: bar,
            borderRadius: bar,
            backgroundColor: color,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: bar,
            height: len,
            borderRadius: bar,
            backgroundColor: color,
          }}
        />
      </View>
    </View>
  );
}
