import React, { type ErrorInfo, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/** Surfaces JS render crashes instead of a silent white screen. */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <View style={{ flex: 1, backgroundColor: '#0B0F17', padding: 24, paddingTop: 64 }}>
        <Text style={{ color: '#E8EDF5', fontSize: 20, fontWeight: '700', marginBottom: 8 }}>
          Bir hata oluştu
        </Text>
        <ScrollView style={{ flex: 1 }}>
          <Text style={{ color: '#B85C5C', fontFamily: 'monospace' }}>{error.message}</Text>
          {error.stack ? (
            <Text style={{ color: '#9AA6B2', marginTop: 12, fontSize: 12 }}>{error.stack}</Text>
          ) : null}
        </ScrollView>
        <Pressable
          onPress={() => this.setState({ error: null })}
          style={{
            marginTop: 16,
            backgroundColor: '#3F8F7A',
            padding: 14,
            borderRadius: 10,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '600' }}>Tekrar dene</Text>
        </Pressable>
      </View>
    );
  }
}
