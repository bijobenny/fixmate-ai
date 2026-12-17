import React, { useState } from 'react';
import {
  Image,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';

export default function WebSourceCard({ source }) {
  const [faviconFailed, setFaviconFailed] = useState(false);

  const handleOpenSource = async () => {
    const rawUrl = String(source?.url || '').trim();
    if (!/^https?:\/\//i.test(rawUrl)) return;
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(rawUrl, '_blank', 'noopener,noreferrer');
      } else {
        await Linking.openURL(rawUrl);
      }
    } catch {
      // Ignore invalid external URL open failures gracefully
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.headerLeft}>
          <View style={styles.faviconBox}>
            {source.favicon_url && !faviconFailed ? (
              <Image
                source={{ uri: source.favicon_url }}
                style={styles.favicon}
                onError={() => setFaviconFailed(true)}
              />
            ) : (
              <MaterialCommunityIcons name="web" size={16} color={COLORS.blue} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={2}>
              {source.title || source.domain}
            </Text>
            <Text style={styles.domain} numberOfLines={1}>
              {source.domain}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleOpenSource}
          activeOpacity={0.8}
          style={styles.openBtn}
          accessibilityLabel={`Open source ${source.domain}`}
        >
          <Text style={styles.openBtnText}>Open Source</Text>
          <MaterialCommunityIcons name="open-in-new" size={13} color={COLORS.cyan} />
        </TouchableOpacity>
      </View>

      {source.snippet ? (
        <Text style={styles.snippet} numberOfLines={3}>
          {source.snippet}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.25)',
    borderRadius: RADII.md,
    padding: 12,
    marginTop: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  faviconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: COLORS.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  favicon: {
    width: 18,
    height: 18,
    borderRadius: 3,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    lineHeight: 18,
  },
  domain: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.blue,
    marginTop: 2,
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.cyanSoft,
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.35)',
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  openBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.cyan,
  },
  snippet: {
    fontSize: 12,
    lineHeight: 17.5,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
});
