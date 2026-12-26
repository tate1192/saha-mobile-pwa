import { useRef } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { api } from '@/src/api/client';
import { qk } from '@/src/api/query-keys';
import type { Job } from '@/src/api/types';
import { useCapability } from '@/src/auth/store';
import { AppBar } from '@/src/components/AppBar';
import { JobStatusBadge } from '@/src/components/Badge';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { LocationCard } from '@/src/components/LocationCard';
import { Screen } from '@/src/components/Screen';
import { captureCurrentLocation } from '@/src/gps/location';
import { AppColors, darkColors, lightColors, radius, spacing } from '@/src/theme';
import { useTheme } from '@/src/theme/ThemeProvider';
import { confirmAction } from '@/src/utils/confirm';
import { formatDate, formatDayLabel, formatTime } from '@/src/utils/date';
import { priorityColor } from '@/src/utils/labels';
import { showMessage } from '@/src/utils/message';

export default function JobDetailScreen() {
  const { colors, isDark } = useTheme();
  const styles = isDark ? darkStyles : lightStyles;

  const params = useLocalSearchParams();
  const rawId = params.id;
  const id = Number(Array.isArray(rawId) ? rawId[0] : rawId);
  const canExecute = useCapability('jobs.execute');
  const canTrack = useCapability('gps.track');
  const queryClient = useQueryClient();

  const { data: job, isLoading, isError, error } = useQuery({
    queryKey: qk.job(id),
    queryFn: () => api.getJob(id),
    enabled: Number.isFinite(id),
  });

  const statusMutation = useMutation({
    mutationFn: (action: 'start' | 'done' | 'cancel') => api.updateJobStatus(id, action),
    onSuccess: (_updated, action) => {
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: qk.job(id) });
      if (action === 'done') {
        showMessage('Tamamlandı', 'İş başarıyla bitirildi.');
      }
    },
    onError: (caught) => {
      showMessage('Hata', caught instanceof Error ? caught.message : 'İşlem yapılamadı.');
    },
  });

  const locationAbortRef = useRef<AbortController | null>(null);

  const locationMutation = useMutation({
    mutationFn: async () => {
      const controller = new AbortController();
      locationAbortRef.current = controller;

      try {
        const location = await captureCurrentLocation(controller.signal);
        return await api.saveJobLocation(id, location);
      } finally {
        if (locationAbortRef.current === controller) {
          locationAbortRef.current = null;
        }
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.job(id) });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      showMessage('Konum alındı', 'Konum iş kaydına eklendi.');
    },
    onError: (caught) => {
      if (caught instanceof Error && caught.name === 'AbortError') return;
      showMessage(
        'Konum alınamadı',
        caught instanceof Error ? caught.message : 'Cihaz konumu okunamadı.',
      );
    },
  });

  if (isLoading) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']}>
        <AppBar title="İş" />
        <View style={styles.center}>
          <ActivityIndicator color={colors.primaryDark} />
        </View>
      </Screen>
    );
  }

  if (isError || !job) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']}>
        <AppBar title="İş" />
        <View style={styles.center}>
          <Text style={styles.errorTitle}>İş yüklenemedi</Text>
          <Text style={styles.errorText}>
            {error instanceof Error ? error.message : 'Kayıt bulunamadı.'}
          </Text>
          <Button title="Geri dön" variant="secondary" onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  const endTime =
    job.end_date &&
    new Date(job.end_date).getTime() >= new Date(job.start_date).getTime()
      ? ` - ${formatTime(job.end_date)}`
      : '';

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <AppBar title={job.name} subtitle={job.subject} />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <Card>
          <View style={styles.rowBetween}>
            <Text style={styles.subject}>{job.subject}</Text>
            <JobStatusBadge status={job.status} />
          </View>
          <Text style={styles.customer}>{job.customer.name}</Text>
          <Text style={styles.address}>
            {job.address.name} · {job.address.street}
            {'\n'}
            {job.address.district}/{job.address.city}
          </Text>

          <View style={styles.actionRow}>
            {job.customer.phone ? (
              <Button
                title="Ara"
                variant="secondary"
                onPress={() => void Linking.openURL(`tel:${job.customer.phone}`)}
                style={styles.flex}
              />
            ) : null}
            <Button
              title="Yol tarifi"
              variant="ghost"
              onPress={() => openMaps(job)}
              style={styles.flex}
            />
          </View>
        </Card>

        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Plan</Text>
          <InfoRow
            label="Tarih"
            value={`${formatDayLabel(job.start_date)} · ${formatTime(job.start_date)}${endTime}`}
          />
          <InfoRow label="Ekip" value={job.team.name} />
          <InfoRow
            label="Öncelik"
            value={priorityLabel(job.priority)}
            valueColor={priorityColor(job.priority, colors)}
          />
          <InfoRow label="Oluşturma" value={formatDate(job.write_date)} />
        </Card>

        {job.description ? (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Açıklama</Text>
            <Text style={styles.description}>{job.description}</Text>
          </Card>
        ) : null}

        <LocationCard
          location={job.location}
          canTrack={canTrack && !['done', 'cancel'].includes(job.status)}
          loading={locationMutation.isPending}
          onCapture={() => locationMutation.mutate()}
          onCancel={() => locationAbortRef.current?.abort()}
        />

        {job.status === 'done' || job.status === 'cancel' ? (
          <View style={styles.closedBanner}>
            <Text style={styles.closedText}>
              Bu iş {job.status === 'done' ? 'tamamlandı' : 'iptal edildi'}.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {canExecute && (job.status === 'planned' || job.status === 'progress') ? (
        <View style={styles.bottomBar}>
          {job.status === 'planned' ? (
            <Button
              title="Servise başla"
              onPress={() => statusMutation.mutate('start')}
              loading={statusMutation.isPending}
            />
          ) : (
            <Button
              title="İşi bitir"
              onPress={() =>
                confirmAction(
                  'İşi bitir',
                  'Bu işi tamamlandı olarak işaretlemek istiyor musun?',
                  () => statusMutation.mutate('done'),
                )
              }
              loading={statusMutation.isPending}
            />
          )}
        </View>
      ) : null}
    </Screen>
  );
}

function InfoRow({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  const { isDark } = useTheme();
  const styles = isDark ? darkStyles : lightStyles;

  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, valueColor ? { color: valueColor } : null]}>{value}</Text>
    </View>
  );
}

function priorityLabel(priority: string): string {
  switch (priority) {
    case '3':
      return 'Acil';
    case '2':
      return 'Yüksek';
    case '1':
      return 'Normal';
    default:
      return 'Düşük';
  }
}

function openMaps(job: Job) {
  const { lat, lng, street, district, city } = job.address;
  const query =
    lat != null && lng != null
      ? `${lat},${lng}`
      : [street, district, city].filter(Boolean).join(', ');
  void Linking.openURL(
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 120,
    gap: spacing.md,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  subject: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  customer: {
    marginTop: spacing.md,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  address: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  flex: {
    flex: 1,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  infoLabel: {
    fontSize: 13,
    color: colors.muted,
  },
  infoValue: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'right',
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.text,
  },
  closedBanner: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
  },
  closedText: {
    fontSize: 12,
    color: colors.muted,
  },
  bottomBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  errorText: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);