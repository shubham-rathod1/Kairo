import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { DailyReportPanel } from '@/components/daily-report';
import { GateCard } from '@/components/gate-card';
import { PeriodReportPanel } from '@/components/period-report';
import { Segmented } from '@/components/segmented';
import { useGate } from '@/store/hunt';
import { space, useTheme } from '@/theme';

type Range = 'daily' | 'weekly' | 'monthly';

/** Reports, reached from Status: today's report, the week (with its gate) and the month in numbers. */
export default function Reports() {
  const c = useTheme();
  const params = useLocalSearchParams<{ range?: string }>();
  const [range, setRange] = useState<Range>(params.range === 'weekly' || params.range === 'monthly' ? params.range : 'daily');
  const gate = useGate();
  const lastGate = useGate(-1);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl, gap: space.xl }} contentInsetAdjustmentBehavior="automatic">
      <Segmented
        value={range}
        onChange={setRange}
        options={[
          { value: 'daily', label: 'Today' },
          { value: 'weekly', label: 'Week' },
          { value: 'monthly', label: 'Month' },
        ]}
      />
      {range === 'weekly' ? (
        <View style={{ gap: space.md }}>
          <GateCard gate={gate} />
          <GateCard gate={lastGate} past />
        </View>
      ) : null}
      <View>{range === 'daily' ? <DailyReportPanel /> : <PeriodReportPanel range={range} />}</View>
    </ScrollView>
  );
}
