import { StyleSheet, Text, View } from 'react-native';
import type { JobStatus } from '@/src/api/types';
import { AppColors, darkColors, lightColors, radius, spacing } from '@/src/theme';
import { useTheme } from '@/src/theme/ThemeProvider';
import { JOB_STATUS } from '@/src/utils/labels';

type Variant = 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'primary';

function createPalette(colors: AppColors): Record<Variant, { background: string; foreground: string }> {
  return {
    neutral: { background: colors.surfaceAlt, foreground: colors.muted },
    info: { background: colors.infoSoft, foreground: colors.info },
    warning: { background: colors.warningSoft, foreground: colors.warning },
    success: { background: colors.successSoft, foreground: colors.success },
    danger: { background: colors.dangerSoft, foreground: colors.dangerText },
    primary: { background: colors.primarySoft, foreground: colors.primaryDark },
  };
}

const lightPalette = createPalette(lightColors);
const darkPalette = createPalette(darkColors);

export function Badge({ label, variant = 'neutral' }: { label: string; variant?: Variant }) {
  const { isDark } = useTheme();
  const palette = isDark ? darkPalette : lightPalette;
  const tone = palette[variant];

  return (
    <View style={[styles.badge, { backgroundColor: tone.background }]}>
      <Text style={[styles.label, { color: tone.foreground }]}>{label}</Text>
    </View>
  );
}

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const meta = JOB_STATUS[status];
  return <Badge label={meta.label} variant={meta.variant} />;
}


const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
  },
});
