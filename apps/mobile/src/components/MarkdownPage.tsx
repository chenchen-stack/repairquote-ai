import React from "react";
import { ScrollView, Text, View, StyleSheet } from "react-native";
import { colors, spacing, typography } from "../theme";

/**
 * Lightweight Markdown renderer for legal pages (headings, bullets, bold,
 * italics, paragraphs). Avoids pulling in a full markdown dependency.
 */
export function MarkdownPage({ content }: { content: string }) {
  const blocks = content.split(/\n\n+/);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}>
      {blocks.map((block, i) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        if (trimmed.startsWith("# ")) {
          return <Text key={i} style={styles.h1}>{strip(trimmed.slice(2))}</Text>;
        }
        if (trimmed.startsWith("## ")) {
          return <Text key={i} style={styles.h2}>{strip(trimmed.slice(3))}</Text>;
        }
        if (trimmed.startsWith("_") && trimmed.endsWith("_")) {
          return <Text key={i} style={styles.italic}>{trimmed.slice(1, -1)}</Text>;
        }
        if (/^[-*] /m.test(trimmed)) {
          const items = trimmed.split("\n").filter((l) => /^[-*] /.test(l.trim()));
          return (
            <View key={i} style={{ marginBottom: spacing.md }}>
              {items.map((item, j) => (
                <View key={j} style={styles.bulletRow}>
                  <Text style={styles.bullet}>{"\u2022"}</Text>
                  <Text style={styles.body}>{strip(item.replace(/^[-*] /, "").trim())}</Text>
                </View>
              ))}
            </View>
          );
        }
        return <Text key={i} style={[styles.body, { marginBottom: spacing.md }]}>{strip(trimmed.replace(/\n/g, " "))}</Text>;
      })}
    </ScrollView>
  );
}

/** Remove **bold** markers (we render uniformly for simplicity). */
function strip(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, "$1");
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  h1: { ...typography.title, fontSize: 24, marginBottom: spacing.md },
  h2: { ...typography.heading, marginTop: spacing.sm, marginBottom: spacing.sm },
  body: { ...typography.body, lineHeight: 24, flex: 1 },
  italic: { ...typography.secondary, fontStyle: "italic", marginBottom: spacing.md },
  bulletRow: { flexDirection: "row", gap: 8, marginBottom: 4, paddingRight: spacing.md },
  bullet: { ...typography.body, lineHeight: 24 },
});
